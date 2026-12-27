import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { system_oauth2_access_token, system_oauth2_client, system_oauth2_refresh_token } from '@prisma/client';

import { OAUTH2_ACCESS_TOKEN_KEY } from '../../../common/constant/constants';
import { RequestContext } from '../../../common/context/request-context';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { OAuth2ClientService } from './oauth2-client.service';

/** 写入 Redis 的访问令牌缓存结构，字段与 Java OAuth2AccessTokenDO 的 JSON 对齐 */
interface CachedAccessToken {
  id: number;
  accessToken: string;
  refreshToken: string;
  userId: number;
  userType: number;
  tenantId: number;
  userInfo: Record<string, string | null>;
  clientId: string;
  scopes: string[] | null;
  expiresTime: number;
}

/**
 * OAuth2 令牌 Service，对应芋道 OAuth2TokenServiceImpl。
 * 访问令牌缓存格式与 Java 端 Redis `oauth2_access_token:{token}` 保持一致。
 */
@Injectable()
export class OAuth2TokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly oauth2ClientService: OAuth2ClientService,
  ) {}

  /** 创建访问令牌（包含刷新令牌） */
  async createAccessToken(
    userId: bigint,
    userType: number,
    clientId: string,
    scopes: string[] | null,
  ): Promise<system_oauth2_access_token> {
    const client = await this.oauth2ClientService.validOAuthClient(clientId);
    const refreshToken = await this.createRefreshToken(userId, userType, client, scopes);
    return this.createAccessTokenFromRefresh(refreshToken, client);
  }

  /** 使用刷新令牌刷新访问令牌 */
  async refreshAccessToken(
    refreshToken: string,
    clientId: string,
  ): Promise<system_oauth2_access_token> {
    const refreshTokenDO = await this.prisma.client.system_oauth2_refresh_token.findFirst({
      where: { refresh_token: refreshToken },
    });
    if (!refreshTokenDO) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, '无效的刷新令牌');
    }
    const client = await this.oauth2ClientService.validOAuthClient(clientId);
    if (clientId !== refreshTokenDO.client_id) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, '刷新令牌的客户端编号不正确');
    }
    if (refreshTokenDO.expires_time.getTime() <= Date.now()) {
      // 已过期：删除该刷新令牌与其访问令牌，保留已执行的删除（对应 Java @Transactional(noRollbackFor)）
      await this.removeAccessTokenListByRefreshToken(refreshToken, null);
      await this.prisma.client.system_oauth2_refresh_token.updateMany({
        where: { id: refreshTokenDO.id },
        data: { deleted: true },
      });
      throw exception0(GlobalErrorCodeConstants.UNAUTHORIZED.code, '刷新令牌已过期');
    }
    return this.createAccessTokenFromRefresh(refreshTokenDO, client);
  }

  /** 移除指定用户的全部登录令牌，对应芋道 removeAdminUserTokens（用户禁用、删除、导入禁用时调用） */
  async removeAdminUserTokens(userIds: bigint[]): Promise<void> {
    const uniqueIds = [...new Set(userIds.map((id) => id.toString()))].map((id) => BigInt(id));
    if (uniqueIds.length === 0) {
      return;
    }
    const batchSize = 500;
    const tokenKeys = new Set<string>();
    for (let index = 0; index < uniqueIds.length; index += batchSize) {
      const batch = uniqueIds.slice(index, index + batchSize);
      const where = { user_id: { in: batch }, user_type: UserTypeEnum.ADMIN };
      const [codes, refreshTokens, accessTokens] = await Promise.all([
        this.prisma.client.system_oauth2_code.findMany({ where }),
        this.prisma.client.system_oauth2_refresh_token.findMany({ where }),
        this.prisma.client.system_oauth2_access_token.findMany({ where }),
      ]);
      if (codes.length > 0) {
        await this.prisma.client.system_oauth2_code.updateMany({
          where: { id: { in: codes.map((item) => item.id) } },
          data: { deleted: true },
        });
      }
      if (accessTokens.length > 0) {
        await this.prisma.client.system_oauth2_access_token.updateMany({
          where: { id: { in: accessTokens.map((item) => item.id) } },
          data: { deleted: true },
        });
      }
      if (refreshTokens.length > 0) {
        await this.prisma.client.system_oauth2_refresh_token.updateMany({
          where: { id: { in: refreshTokens.map((item) => item.id) } },
          data: { deleted: true },
        });
      }
      for (const token of accessTokens) {
        tokenKeys.add(token.access_token);
        tokenKeys.add(token.refresh_token);
      }
      for (const token of refreshTokens) {
        tokenKeys.add(token.refresh_token);
      }
    }
    if (tokenKeys.size > 0) {
      await this.redis.delete(...[...tokenKeys].map((token) => this.buildCacheKey(token)));
    }
  }

  /** 删除访问令牌，同时删除同一刷新令牌下的全部访问令牌与刷新令牌 */
  async removeAccessToken(accessToken: string): Promise<system_oauth2_access_token | null> {
    const accessTokenDO = await this.prisma.client.system_oauth2_access_token.findFirst({
      where: { access_token: accessToken },
    });
    if (!accessTokenDO) {
      return null;
    }
    await this.removeAccessTokenListByRefreshToken(accessTokenDO.refresh_token, accessTokenDO);
    await this.prisma.client.system_oauth2_refresh_token.updateMany({
      where: { refresh_token: accessTokenDO.refresh_token },
      data: { deleted: true },
    });
    await this.redis.delete(this.buildCacheKey(accessTokenDO.refresh_token));
    return accessTokenDO;
  }

  private async createRefreshToken(
    userId: bigint,
    userType: number,
    client: system_oauth2_client,
    scopes: string[] | null,
  ): Promise<system_oauth2_refresh_token> {
    const expiresTime = new Date(Date.now() + client.refresh_token_validity_seconds * 1000);
    return this.prisma.client.system_oauth2_refresh_token.create({
      data: {
        refresh_token: this.generateToken(),
        user_id: userId,
        user_type: userType,
        client_id: client.client_id,
        scopes: scopes ? JSON.stringify(scopes) : null,
        expires_time: expiresTime,
      },
    });
  }

  private async createAccessTokenFromRefresh(
    refreshTokenDO: system_oauth2_refresh_token,
    client: system_oauth2_client,
  ): Promise<system_oauth2_access_token> {
    const userInfo = await this.buildUserInfo(refreshTokenDO.user_id, refreshTokenDO.user_type);
    const expiresTime = new Date(Date.now() + client.access_token_validity_seconds * 1000);
    const tenantId = refreshTokenDO.tenant_id ?? RequestContext.getTenantId() ?? 0n;
    const created = await this.prisma.client.system_oauth2_access_token.create({
      data: {
        access_token: this.generateToken(),
        refresh_token: refreshTokenDO.refresh_token,
        user_id: refreshTokenDO.user_id,
        user_type: refreshTokenDO.user_type,
        user_info: JSON.stringify(userInfo),
        client_id: client.client_id,
        scopes: refreshTokenDO.scopes,
        expires_time: expiresTime,
        tenant_id: tenantId,
      },
    });
    await this.cacheAccessToken(created, userInfo);
    return created;
  }

  /** 删除刷新令牌下的所有访问令牌，并清理对应 Redis 缓存 */
  private async removeAccessTokenListByRefreshToken(
    refreshToken: string,
    accessTokenDO: system_oauth2_access_token | null,
  ): Promise<void> {
    const accessTokens = await this.prisma.client.system_oauth2_access_token.findMany({
      where: { refresh_token: refreshToken },
    });
    if (accessTokenDO && !accessTokens.some((token) => token.id === accessTokenDO.id)) {
      accessTokens.push(accessTokenDO);
    }
    if (accessTokens.length === 0) {
      return;
    }
    const sorted = [...accessTokens].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    for (const token of sorted) {
      await this.prisma.client.system_oauth2_access_token.updateMany({
        where: { id: token.id },
        data: { deleted: true },
      });
    }
    await this.redis.delete(...accessTokens.map((token) => this.buildCacheKey(token.access_token)));
  }

  /** 加载用户信息，供认证守卫构建 LoginUser 使用 */
  private async buildUserInfo(
    userId: bigint,
    userType: number,
  ): Promise<Record<string, string | null>> {
    if (userId <= 0n) {
      return {};
    }
    if (userType === UserTypeEnum.ADMIN) {
      const user = await this.prisma.client.system_users.findFirst({ where: { id: userId } });
      if (!user) {
        return {};
      }
      return {
        nickname: user.nickname,
        deptId: user.dept_id !== null ? user.dept_id.toString() : null,
      };
    }
    if (userType === UserTypeEnum.MEMBER) {
      return {};
    }
    throw new Error(`未知用户类型：${userType}`);
  }

  private async cacheAccessToken(
    accessTokenDO: system_oauth2_access_token,
    userInfo: Record<string, string | null>,
  ): Promise<void> {
    const payload: CachedAccessToken = {
      id: Number(accessTokenDO.id),
      accessToken: accessTokenDO.access_token,
      refreshToken: accessTokenDO.refresh_token,
      userId: Number(accessTokenDO.user_id),
      userType: accessTokenDO.user_type,
      tenantId: Number(accessTokenDO.tenant_id),
      userInfo,
      clientId: accessTokenDO.client_id,
      scopes: this.parseScopes(accessTokenDO.scopes),
      expiresTime: accessTokenDO.expires_time.getTime(),
    };
    const ttlSeconds = Math.floor((payload.expiresTime - Date.now()) / 1000);
    if (ttlSeconds <= 0) {
      return;
    }
    await this.redis.set(this.buildCacheKey(accessTokenDO.access_token), JSON.stringify(payload), ttlSeconds);
  }

  private parseScopes(value: string | null): string[] | null {
    if (!value) {
      return null;
    }
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map(String) : null;
    } catch {
      return null;
    }
  }

  private buildCacheKey(token: string): string {
    return OAUTH2_ACCESS_TOKEN_KEY.replace('%s', token);
  }

  private generateToken(): string {
    return randomBytes(16).toString('hex');
  }
}
