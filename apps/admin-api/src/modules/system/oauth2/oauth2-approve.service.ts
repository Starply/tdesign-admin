import { Injectable } from '@nestjs/common';
import type { system_oauth2_approve } from '@prisma/client';

import { PrismaService } from '../../../framework/prisma/prisma.service';

/** 授权有效期：1 个月，与芋道 OAuth2ApproveServiceImpl 一致 */
const APPROVE_EXPIRE_DAYS = 30;

/**
 * OAuth2 授权记录 Service，对应芋道 `OAuth2ApproveServiceImpl`。
 * 记录用户对某个客户端、某个 scope 的同意/拒绝结果，用于「自动授权」判断。
 */
@Injectable()
export class OAuth2ApproveService {
  constructor(private readonly prisma: PrismaService) {}

  /** 校验用户是否已经预先授权了全部 scope，用于判断能否自动通过 */
  async checkForPreApproval(
    userId: bigint,
    userType: number,
    clientId: string,
    requestedScopes: string[],
  ): Promise<boolean> {
    if (requestedScopes.length === 0) {
      return true;
    }
    const approves = await this.getApproveList(userId, userType, clientId);
    const approvedScopes = new Set(
      approves
        .filter((approve) => approve.approved && approve.expires_time.getTime() > Date.now())
        .map((approve) => approve.scope),
    );
    return requestedScopes.every((scope) => approvedScopes.has(scope));
  }

  /** 记录用户本次的授权结果，未变化的 scope 不重复写入 */
  async updateAfterApproval(
    userId: bigint,
    userType: number,
    clientId: string,
    scopes: Record<string, boolean>,
  ): Promise<void> {
    const approveList = await this.getApproveList(userId, userType, clientId);
    const approveMap = new Map(approveList.map((approve) => [approve.scope, approve]));
    const expiresTime = new Date(Date.now() + APPROVE_EXPIRE_DAYS * 24 * 60 * 60 * 1000);

    for (const [scope, approved] of Object.entries(scopes)) {
      const approve = approveMap.get(scope);
      if (!approve) {
        await this.prisma.client.system_oauth2_approve.create({
          data: {
            user_id: userId,
            user_type: userType,
            client_id: clientId,
            scope,
            approved,
            expires_time: expiresTime,
          },
        });
        continue;
      }
      if (approve.approved === approved && approve.expires_time.getTime() > Date.now()) {
        continue;
      }
      await this.prisma.client.system_oauth2_approve.updateMany({
        where: { id: approve.id },
        data: { approved, expires_time: expiresTime, update_time: new Date() },
      });
    }
  }

  /** 按用户与客户端获得授权记录 */
  async getApproveList(
    userId: bigint,
    userType: number,
    clientId: string,
  ): Promise<system_oauth2_approve[]> {
    return this.prisma.client.system_oauth2_approve.findMany({
      where: { user_id: userId, user_type: userType, client_id: clientId },
      orderBy: { id: 'asc' },
    });
  }
}
