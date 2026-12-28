import { Injectable } from '@nestjs/common';
import { Prisma, type system_oauth2_client } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import type { OAuth2ClientPageReqDto, OAuth2ClientSaveReqDto } from './oauth2-client.dto';

/**
 * OAuth2 客户端 Service，对应芋道 OAuth2ClientServiceImpl。
 */
@Injectable()
export class OAuth2ClientService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** 创建 OAuth2 客户端 */
  async createOAuth2Client(reqVO: OAuth2ClientSaveReqDto): Promise<bigint> {
    await this.validateClientIdExists(null, reqVO.clientId);
    this.validateAdditionalInformation(reqVO.additionalInformation);
    const created = await this.prisma.client.system_oauth2_client.create({
      data: {
        client_id: reqVO.clientId,
        secret: reqVO.secret,
        name: reqVO.name,
        logo: reqVO.logo ?? '',
        description: reqVO.description ?? null,
        status: reqVO.status,
        access_token_validity_seconds: reqVO.accessTokenValiditySeconds,
        refresh_token_validity_seconds: reqVO.refreshTokenValiditySeconds,
        redirect_uris: JSON.stringify(reqVO.redirectUris ?? []),
        authorized_grant_types: JSON.stringify(reqVO.authorizedGrantTypes ?? []),
        scopes: reqVO.scopes !== undefined && reqVO.scopes !== null ? JSON.stringify(reqVO.scopes) : null,
        auto_approve_scopes: JSON.stringify(reqVO.autoApproveScopes ?? []),
        authorities: JSON.stringify(reqVO.authorities ?? []),
        resource_ids: JSON.stringify(reqVO.resourceIds ?? []),
        additional_information: reqVO.additionalInformation ?? '{}',
      },
    });
    return created.id;
  }

  /** 更新 OAuth2 客户端 */
  async updateOAuth2Client(reqVO: OAuth2ClientSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateOAuth2ClientExists(id);
    await this.validateClientIdExists(id, reqVO.clientId);
    this.validateAdditionalInformation(reqVO.additionalInformation);

    const data: Prisma.system_oauth2_clientUpdateManyMutationInput = {
      client_id: reqVO.clientId,
      secret: reqVO.secret,
      name: reqVO.name,
      logo: reqVO.logo ?? '',
      status: reqVO.status,
      access_token_validity_seconds: reqVO.accessTokenValiditySeconds,
      refresh_token_validity_seconds: reqVO.refreshTokenValiditySeconds,
      redirect_uris: JSON.stringify(reqVO.redirectUris ?? []),
      authorized_grant_types: JSON.stringify(reqVO.authorizedGrantTypes ?? []),
      auto_approve_scopes: JSON.stringify(reqVO.autoApproveScopes ?? []),
      authorities: JSON.stringify(reqVO.authorities ?? []),
      resource_ids: JSON.stringify(reqVO.resourceIds ?? []),
      additional_information: reqVO.additionalInformation ?? '{}',
      update_time: new Date(),
    };
    if (reqVO.description !== undefined && reqVO.description !== null) {
      data.description = reqVO.description;
    }
    if (reqVO.scopes !== undefined && reqVO.scopes !== null) {
      data.scopes = JSON.stringify(reqVO.scopes);
    }
    await this.prisma.client.system_oauth2_client.updateMany({ where: { id: id! }, data });
    await this.evictOAuth2ClientCache();
  }

  /** 删除 OAuth2 客户端 */
  async deleteOAuth2Client(id: bigint): Promise<void> {
    await this.validateOAuth2ClientExists(id);
    await this.prisma.client.system_oauth2_client.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictOAuth2ClientCache();
  }

  /** 批量删除 OAuth2 客户端 */
  async deleteOAuth2ClientList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_oauth2_client.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictOAuth2ClientCache();
  }

  /** 获得 OAuth2 客户端 */
  async getOAuth2Client(id: bigint): Promise<system_oauth2_client | null> {
    return this.prisma.client.system_oauth2_client.findFirst({ where: { id } });
  }

  /** 获得 OAuth2 客户端分页 */
  async getOAuth2ClientPage(
    reqVO: OAuth2ClientPageReqDto,
  ): Promise<PageResult<system_oauth2_client>> {
    const where: Prisma.system_oauth2_clientWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_oauth2_client.count({ where }),
      this.prisma.client.system_oauth2_client.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 根据客户端编号获得客户端 */
  async getOAuth2ClientByClientId(clientId: string) {
    return this.prisma.client.system_oauth2_client.findFirst({
      where: { client_id: clientId },
    });
  }

  /** 校验客户端存在且开启，对应芋道 validOAuthClientFromCache 的基础部分 */
  async validOAuthClient(clientId: string) {
    const client = await this.getOAuth2ClientByClientId(clientId);
    if (!client) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_NOT_EXISTS);
    }
    if (client.status === CommonStatusEnum.DISABLE) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_DISABLE);
    }
    return client;
  }

  private async validateOAuth2ClientExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_NOT_EXISTS);
    }
    const client = await this.getOAuth2Client(id);
    if (!client) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_NOT_EXISTS);
    }
  }

  private async validateClientIdExists(id: bigint | null, clientId: string): Promise<void> {
    const client = await this.getOAuth2ClientByClientId(clientId);
    if (!client) {
      return;
    }
    if (id === null || client.id !== id) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_EXISTS);
    }
  }

  private validateAdditionalInformation(value?: string): void {
    if (!value) {
      return;
    }
    try {
      JSON.parse(value);
    } catch {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '附加信息必须是 JSON 格式',
      );
    }
  }

  /** 清理 Java 端 @CacheEvict(cacheNames = OAUTH_CLIENT, allEntries = true) 对应缓存 */
  private async evictOAuth2ClientCache(): Promise<void> {
    await this.redis.deleteByPattern('oauth_client*');
  }
}
