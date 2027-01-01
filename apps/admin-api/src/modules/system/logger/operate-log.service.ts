import { Injectable } from '@nestjs/common';
import { Prisma, type system_operate_log, type system_users } from '@prisma/client';

import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { parseDateTimeRange } from '../utils/system.util';
import type { OperateLogPageReqDto } from './operate-log.dto';

/**
 * 操作日志 Service，对应芋道 OperateLogServiceImpl。
 */
@Injectable()
export class OperateLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得操作日志 */
  async getOperateLog(id: bigint): Promise<system_operate_log | null> {
    return this.prisma.client.system_operate_log.findFirst({ where: { id } });
  }

  /** 创建操作日志，由 OperateLogInterceptor 在标记了 @OperateLog 的接口执行后调用 */
  async createOperateLog(
    data: Prisma.system_operate_logUncheckedCreateInput,
  ): Promise<void> {
    await this.prisma.client.system_operate_log.create({ data });
  }

  /** 获得操作日志分页 */
  async getOperateLogPage(reqVO: OperateLogPageReqDto): Promise<PageResult<system_operate_log>> {
    const where = this.buildOperateLogWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_operate_log.count({ where }),
      this.prisma.client.system_operate_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部操作日志，用于导出 */
  async getOperateLogListByFilters(reqVO: OperateLogPageReqDto): Promise<system_operate_log[]> {
    return this.prisma.client.system_operate_log.findMany({
      where: this.buildOperateLogWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 按用户编号批量获得用户，用于填充操作人昵称 */
  async getUserMap(userIds: bigint[]): Promise<Map<string, system_users>> {
    const uniqueIds = [...new Set(userIds.map((id) => id.toString()))].map((id) => BigInt(id));
    if (uniqueIds.length === 0) {
      return new Map();
    }
    const users = await this.prisma.client.system_users.findMany({
      where: { id: { in: uniqueIds } },
    });
    return new Map(users.map((user) => [user.id.toString(), user]));
  }

  private buildOperateLogWhere(reqVO: OperateLogPageReqDto): Prisma.system_operate_logWhereInput {
    const where: Prisma.system_operate_logWhereInput = {};
    if (reqVO.userId !== undefined && reqVO.userId !== null) {
      where.user_id = BigInt(reqVO.userId);
    }
    if (reqVO.bizId !== undefined && reqVO.bizId !== null) {
      where.biz_id = BigInt(reqVO.bizId);
    }
    if (reqVO.type) {
      where.type = { contains: reqVO.type };
    }
    if (reqVO.subType) {
      where.sub_type = { contains: reqVO.subType };
    }
    if (reqVO.action) {
      where.action = { contains: reqVO.action };
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    return where;
  }
}
