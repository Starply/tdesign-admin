import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { Prisma, type system_social_client } from '@prisma/client';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SocialTypeEnum } from '../enums/system.enums';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import type { SocialClientPageReqDto, SocialClientSaveReqDto } from './social-client.dto';

/**
 * 社交客户端 Service，对应芋道 SocialClientServiceImpl 的 CRUD 部分。
 */
@Injectable()
export class SocialClientService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建社交客户端 */
  async createSocialClient(reqVO: SocialClientSaveReqDto): Promise<bigint> {
    this.validateSocialClientFields(reqVO);
    await this.validateSocialClientUnique(null, reqVO.userType, reqVO.socialType);
    const created = await this.prisma.client.system_social_client.create({
      data: {
        name: reqVO.name,
        social_type: reqVO.socialType,
        user_type: reqVO.userType,
        client_id: reqVO.clientId,
        client_secret: reqVO.clientSecret,
        agent_id: reqVO.agentId ?? null,
        public_key: reqVO.publicKey ?? null,
        status: reqVO.status,
      },
    });
    return created.id;
  }

  /** 更新社交客户端 */
  async updateSocialClient(reqVO: SocialClientSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateSocialClientExists(id);
    this.validateSocialClientFields(reqVO);
    await this.validateSocialClientUnique(id, reqVO.userType, reqVO.socialType);

    const data: Prisma.system_social_clientUpdateManyMutationInput = {
      name: reqVO.name,
      social_type: reqVO.socialType,
      user_type: reqVO.userType,
      client_id: reqVO.clientId,
      client_secret: reqVO.clientSecret,
      status: reqVO.status,
      update_time: new Date(),
    };
    if (reqVO.agentId !== undefined && reqVO.agentId !== null) {
      data.agent_id = reqVO.agentId;
    }
    if (reqVO.publicKey !== undefined && reqVO.publicKey !== null) {
      data.public_key = reqVO.publicKey;
    }
    await this.prisma.client.system_social_client.updateMany({ where: { id: id! }, data });
  }

  /** 删除社交客户端 */
  async deleteSocialClient(id: bigint): Promise<void> {
    await this.validateSocialClientExists(id);
    await this.prisma.client.system_social_client.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除社交客户端 */
  async deleteSocialClientList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_social_client.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得社交客户端 */
  async getSocialClient(id: bigint): Promise<system_social_client | null> {
    return this.prisma.client.system_social_client.findFirst({ where: { id } });
  }

  /** 获得社交客户端分页 */
  async getSocialClientPage(
    reqVO: SocialClientPageReqDto,
  ): Promise<PageResult<system_social_client>> {
    const where: Prisma.system_social_clientWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.socialType !== undefined && reqVO.socialType !== null) {
      where.social_type = reqVO.socialType;
    }
    if (reqVO.userType !== undefined && reqVO.userType !== null) {
      where.user_type = reqVO.userType;
    }
    if (reqVO.clientId) {
      where.client_id = { contains: reqVO.clientId };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_social_client.count({ where }),
      this.prisma.client.system_social_client.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /**
   * 生成社交授权地址，对应芋道 SocialClientServiceImpl#getAuthorizeUrl。
   * 当前按常见平台规则直接拼接授权地址（不依赖 JustAuth SDK）。
   */
  async getAuthorizeUrl(
    socialType: number,
    userType: number,
    redirectUri: string,
  ): Promise<string> {
    const client = await this.prisma.client.system_social_client.findFirst({
      where: { social_type: socialType, user_type: userType },
    });
    if (!client || client.status !== 0) {
      throw exception(SystemErrorCodeConstants.SOCIAL_CLIENT_NOT_EXISTS);
    }
    const state = randomUUID().replaceAll('-', '');
    const clientId = encodeURIComponent(client.client_id);
    const redirect = encodeURIComponent(redirectUri);
    switch (socialType) {
      case SocialTypeEnum.GITEE:
        return `https://gitee.com/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${redirect}&state=${state}`;
      case SocialTypeEnum.DINGTALK:
        return `https://login.dingtalk.com/oauth2/auth?redirect_uri=${redirect}&response_type=code&client_id=${clientId}&scope=openid&state=${state}&prompt=consent`;
      case SocialTypeEnum.WECHAT_ENTERPRISE:
        return `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${clientId}&redirect_uri=${redirect}&response_type=code&scope=snsapi_base&state=${state}#wechat_redirect`;
      case SocialTypeEnum.WECHAT_MP:
        return `https://open.weixin.qq.com/connect/oauth2/authorize?appid=${clientId}&redirect_uri=${redirect}&response_type=code&scope=snsapi_userinfo&state=${state}#wechat_redirect`;
      case SocialTypeEnum.WECHAT_OPEN:
        return `https://open.weixin.qq.com/connect/qrconnect?appid=${clientId}&redirect_uri=${redirect}&response_type=code&scope=snsapi_login&state=${state}#wechat_redirect`;
      case SocialTypeEnum.QQ:
        return `https://graph.qq.com/oauth2.0/authorize?response_type=code&client_id=${clientId}&redirect_uri=${redirect}&state=${state}`;
      case SocialTypeEnum.WEIBO:
        return `https://api.weibo.com/oauth2/authorize?response_type=code&client_id=${clientId}&redirect_uri=${redirect}&state=${state}`;
      default:
        throw exception(
          SystemErrorCodeConstants.SOCIAL_USER_AUTH_FAILURE,
          '暂不支持该社交平台的网页授权',
        );
    }
  }

  private validateSocialClientFields(reqVO: SocialClientSaveReqDto): void {
    if (reqVO.socialType === SocialTypeEnum.WECHAT_ENTERPRISE && !reqVO.agentId) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, 'agentId 不能为空');
    }
    if (reqVO.socialType === SocialTypeEnum.ALIPAY_MINI_PROGRAM && !reqVO.publicKey) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, 'publicKey 不能为空');
    }
  }

  private async validateSocialClientExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.SOCIAL_CLIENT_NOT_EXISTS);
    }
    const client = await this.getSocialClient(id);
    if (!client) {
      throw exception(SystemErrorCodeConstants.SOCIAL_CLIENT_NOT_EXISTS);
    }
  }

  private async validateSocialClientUnique(
    id: bigint | null,
    userType: number,
    socialType: number,
  ): Promise<void> {
    const client = await this.prisma.client.system_social_client.findFirst({
      where: { social_type: socialType, user_type: userType },
    });
    if (client && (id === null || client.id !== id)) {
      throw exception(SystemErrorCodeConstants.SOCIAL_CLIENT_UNIQUE);
    }
  }
}
