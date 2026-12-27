import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../framework/prisma/prisma.service';
import { LoginResultEnum, LoginLogTypeEnum } from '../enums/system.enums';

/** 创建登录日志的参数，对应芋道 LoginLogCreateReqDTO */
export interface LoginLogCreateReqDto {
  logType: LoginLogTypeEnum;
  traceId?: string;
  userId?: bigint | null;
  userType: number;
  username?: string | null;
  result: LoginResultEnum;
  userIp: string;
  userAgent?: string;
}

/**
 * 登录日志 Service，对应芋道 LoginLogServiceImpl。
 * 当前批次实现创建登录日志，分页查询随 system 模块日志批次补齐。
 */
@Injectable()
export class LoginLogService {
  constructor(private readonly prisma: PrismaService) {}

  async createLoginLog(req: LoginLogCreateReqDto): Promise<void> {
    await this.prisma.client.system_login_log.create({
      data: {
        log_type: BigInt(req.logType),
        trace_id: (req.traceId ?? '').slice(0, 64),
        user_id: req.userId ?? 0n,
        user_type: req.userType,
        username: (req.username ?? '').slice(0, 50),
        result: req.result,
        user_ip: (req.userIp ?? '').slice(0, 50),
        user_agent: (req.userAgent ?? '').slice(0, 512),
      },
    });
  }
}
