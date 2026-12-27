import { Injectable } from '@nestjs/common';
import type { Request } from 'express';

import {
  AUTHORIZATION_BEARER,
  OAUTH2_ACCESS_TOKEN_KEY,
} from '../../common/constant/constants';
import type { LoginUser } from '../../common/context/request-context';
import { RequestContext } from '../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../common/exception/global-error-code.constants';
import { exception0 } from '../../common/exception/service-exception.util';
import { UserTypeEnum } from '../../common/enums/user-type.enum';
import { getHeaderString } from '../../common/utils/header.util';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

/** Redis / MySQL 中缓存的访问令牌结构，与芋道 OAuth2AccessTokenDO 的 JSON 字段对齐 */
export interface OAuth2AccessTokenPayload {
  id?: number;
  accessToken?: string;
  refreshToken?: string;
  userId: number;
  userType: number;
  tenantId?: number;
  userInfo?: Record<string, string>;
  clientId?: string;
  scopes?: string[] | null;
  expiresTime: number;
}

/**
 * 令牌服务，对应芋道 OAuth2TokenService + OAuth2AccessTokenRedisDAO。
 * 优先从 Redis 读取 `oauth2_access_token:{token}`，缓存缺失时回源 MySQL 并回填缓存。
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly config: AppConfigService,
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
  ) {}

  /** 从请求头 / 查询参数中提取访问令牌，逻辑与芋道 SecurityFrameworkUtils.obtainAuthorization 一致 */
  obtainAuthorization(request: Request): string | null {
    let token = getHeaderString(request.headers[this.config.tokenHeader.toLowerCase()]);
    if (!token) {
      const queryValue = request.query[this.config.tokenParameter];
      token = getHeaderString(
        Array.isArray(queryValue) ? queryValue.map(String) : queryValue?.toString(),
      );
    }
    if (!token) {
      return null;
    }
    const bearerIndex = token.indexOf(`${AUTHORIZATION_BEARER} `);
    return bearerIndex >= 0 ? token.substring(bearerIndex + AUTHORIZATION_BEARER.length + 1).trim() : token;
  }

  /** 获取访问令牌：Redis 优先，缺失时回源 MySQL（访问令牌、刷新令牌兜底），与芋道逻辑一致 */
  async getAccessToken(accessToken: string): Promise<OAuth2AccessTokenPayload | null> {
    const cacheKey = this.buildCacheKey(accessToken);
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      const parsed = this.parseCachedToken(cached);
      if (parsed) {
        return parsed;
      }
    }

    const dbToken = await this.findAccessTokenInDb(accessToken);
    if (dbToken) {
      await this.cacheAccessToken(cacheKey, dbToken);
      return dbToken;
    }

    const refreshToken = await this.findRefreshTokenInDb(accessToken);
    if (refreshToken) {
      await this.cacheAccessToken(cacheKey, refreshToken);
      return refreshToken;
    }
    return null;
  }

  /** 校验访问令牌，失败时抛出与芋道一致的业务异常 */
  async checkAccessToken(accessToken: string): Promise<OAuth2AccessTokenPayload> {
    const accessTokenPayload = await this.getAccessToken(accessToken);
    if (!accessTokenPayload) {
      throw exception0(GlobalErrorCodeConstants.UNAUTHORIZED.code, '访问令牌不存在');
    }
    if (this.isExpired(accessTokenPayload.expiresTime)) {
      throw exception0(GlobalErrorCodeConstants.UNAUTHORIZED.code, '访问令牌已过期');
    }
    return accessTokenPayload;
  }

  /** 将令牌转换为登录用户 */
  buildLoginUser(accessTokenPayload: OAuth2AccessTokenPayload): LoginUser {
    return {
      id: BigInt(accessTokenPayload.userId),
      userType: accessTokenPayload.userType,
      tenantId:
        accessTokenPayload.tenantId !== undefined ? BigInt(accessTokenPayload.tenantId) : undefined,
      info: accessTokenPayload.userInfo ?? {},
      scopes: accessTokenPayload.scopes ?? undefined,
      expiresTime: new Date(accessTokenPayload.expiresTime),
    };
  }

  /**
   * 解析请求中的登录用户。
   * 令牌无效时不抛异常，返回 null，由 AuthGuard 根据接口是否需要登录决定是否返回 401。
   */
  async resolveLoginUser(request: Request): Promise<LoginUser | null> {
    const token = this.obtainAuthorization(request);
    if (!token) {
      return null;
    }
    try {
      const accessTokenPayload = await this.checkAccessToken(token);
      return this.buildLoginUser(accessTokenPayload);
    } catch {
      return this.mockLoginUser(token);
    }
  }

  /** 模拟登录，方便本地开发调试；需显式开启 SECURITY_MOCK_ENABLE */
  private mockLoginUser(token: string): LoginUser | null {
    if (!this.config.mockEnable || !token.startsWith(this.config.mockSecret)) {
      return null;
    }
    const userId = token.substring(this.config.mockSecret.length);
    if (!/^\d+$/.test(userId)) {
      return null;
    }
    return {
      id: BigInt(userId),
      userType: UserTypeEnum.ADMIN,
      tenantId: RequestContext.get()?.tenantId,
    };
  }

  private buildCacheKey(accessToken: string): string {
    return OAUTH2_ACCESS_TOKEN_KEY.replace('%s', accessToken);
  }

  private isExpired(expiresTime: number): boolean {
    return expiresTime <= Date.now();
  }

  private parseCachedToken(raw: string): OAuth2AccessTokenPayload | null {
    try {
      const parsed = JSON.parse(raw) as Partial<OAuth2AccessTokenPayload>;
      if (parsed.userId === undefined || parsed.userType === undefined || parsed.expiresTime === undefined) {
        return null;
      }
      return {
        ...parsed,
        userId: Number(parsed.userId),
        userType: Number(parsed.userType),
        tenantId: parsed.tenantId !== undefined ? Number(parsed.tenantId) : undefined,
        expiresTime: Number(parsed.expiresTime),
      };
    } catch {
      return null;
    }
  }

  private async cacheAccessToken(cacheKey: string, payload: OAuth2AccessTokenPayload): Promise<void> {
    if (this.isExpired(payload.expiresTime)) {
      return;
    }
    const ttlSeconds = Math.floor((payload.expiresTime - Date.now()) / 1000);
    if (ttlSeconds <= 0) {
      return;
    }
    await this.redis.set(cacheKey, JSON.stringify(payload), ttlSeconds);
  }

  private async findAccessTokenInDb(accessToken: string): Promise<OAuth2AccessTokenPayload | null> {
    const row = await this.prisma.client.system_oauth2_access_token.findFirst({
      where: { access_token: accessToken },
    });
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      accessToken: row.access_token,
      refreshToken: row.refresh_token,
      userId: Number(row.user_id),
      userType: row.user_type,
      tenantId: Number(row.tenant_id),
      userInfo: this.parseJsonRecord(row.user_info),
      clientId: row.client_id,
      scopes: this.parseJsonStringArray(row.scopes),
      expiresTime: row.expires_time.getTime(),
    };
  }

  private async findRefreshTokenInDb(refreshToken: string): Promise<OAuth2AccessTokenPayload | null> {
    const row = await this.prisma.client.system_oauth2_refresh_token.findFirst({
      where: { refresh_token: refreshToken },
    });
    if (!row) {
      return null;
    }
    const expiresTime = row.expires_time.getTime();
    if (this.isExpired(expiresTime)) {
      return null;
    }
    return {
      id: Number(row.id),
      accessToken: refreshToken,
      refreshToken: row.refresh_token,
      userId: Number(row.user_id),
      userType: row.user_type,
      tenantId: Number(row.tenant_id),
      clientId: row.client_id,
      scopes: this.parseJsonStringArray(row.scopes),
      expiresTime,
    };
  }

  private parseJsonRecord(value: string | null | undefined): Record<string, string> | undefined {
    if (!value) {
      return undefined;
    }
    try {
      const parsed = JSON.parse(value) as unknown;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, string>)
        : undefined;
    } catch {
      return undefined;
    }
  }

  private parseJsonStringArray(value: string | null | undefined): string[] | undefined {
    if (!value) {
      return undefined;
    }
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map(String) : undefined;
    } catch {
      return undefined;
    }
  }
}
