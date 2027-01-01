import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import type { system_oauth2_code } from '@prisma/client';

import { PrismaService } from '../../../framework/prisma/prisma.service';

/** 授权码有效期：10 分钟，与芋道 OAuth2CodeServiceImpl 一致 */
const CODE_EXPIRE_SECONDS = 10 * 60;

/**
 * OAuth2 授权码 Service，对应芋道 `OAuth2CodeServiceImpl`。
 * 授权码用于授权码模式（response_type=code）下，第三方携带 `code` 换取访问令牌。
 */
@Injectable()
export class OAuth2CodeService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建授权码 */
  async createAuthorizationCode(
    userId: bigint,
    userType: number,
    clientId: string,
    scopes: string[],
    redirectUri?: string,
    state?: string,
  ): Promise<system_oauth2_code> {
    return this.prisma.client.system_oauth2_code.create({
      data: {
        user_id: userId,
        user_type: userType,
        code: randomBytes(16).toString('hex'),
        client_id: clientId,
        scopes: JSON.stringify(scopes),
        expires_time: new Date(Date.now() + CODE_EXPIRE_SECONDS * 1000),
        redirect_uri: redirectUri ?? null,
        state: state ?? '',
      },
    });
  }
}
