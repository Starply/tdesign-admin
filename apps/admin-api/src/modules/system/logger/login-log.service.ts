import { Injectable } from '@nestjs/common';
import { Prisma, type system_login_log } from '@prisma/client';

import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { LoginResultEnum, LoginLogTypeEnum } from '../enums/system.enums';
import { parseDateTimeRange } from '../utils/system.util';
import type { LoginLogPageReqDto } from './login-log.dto';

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

  /** 获得登录日志 */
  async getLoginLog(id: bigint): Promise<system_login_log | null> {
    return this.prisma.client.system_login_log.findFirst({ where: { id } });
  }

  /** 获得登录日志分页 */
  async getLoginLogPage(reqVO: LoginLogPageReqDto): Promise<PageResult<system_login_log>> {
    const where = this.buildLoginLogWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_login_log.count({ where }),
      this.prisma.client.system_login_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部登录日志，用于导出 */
  async getLoginLogListByFilters(reqVO: LoginLogPageReqDto): Promise<system_login_log[]> {
    return this.prisma.client.system_login_log.findMany({
      where: this.buildLoginLogWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  private buildLoginLogWhere(reqVO: LoginLogPageReqDto): Prisma.system_login_logWhereInput {
    const where: Prisma.system_login_logWhereInput = {};
    if (reqVO.userIp) {
      where.user_ip = { contains: reqVO.userIp };
    }
    if (reqVO.username) {
      where.username = { contains: reqVO.username };
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    if (reqVO.status === true || reqVO.status === 'true') {
      where.result = LoginResultEnum.SUCCESS;
    } else if (reqVO.status === false || reqVO.status === 'false') {
      where.result = { gt: LoginResultEnum.SUCCESS };
    }
    return where;
  }
}
