import { Injectable } from '@nestjs/common';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';

/**
 * OAuth2 客户端 Service，对应芋道 OAuth2ClientServiceImpl。
 * 当前批次提供客户端合法性校验，应用管理 CRUD 随后续批次补齐。
 */
@Injectable()
export class OAuth2ClientService {
  constructor(private readonly prisma: PrismaService) {}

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
}
