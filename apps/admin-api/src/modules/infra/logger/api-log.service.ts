import { Injectable } from '@nestjs/common';
import type {
  Prisma,
  infra_api_access_log,
  infra_api_error_log,
} from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import { parseDateTimeRange } from '../../system/utils/system.util';
import type {
  ApiAccessLogPageReqDto,
  ApiErrorLogPageReqDto,
} from './api-log.dto';

/** API 错误日志处理状态：未处理 */
const ERROR_LOG_PROCESS_STATUS_INIT = 0;

/**
 * API 访问日志 Service，对应芋道 ApiAccessLogServiceImpl。
 */
@Injectable()
export class ApiAccessLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得 API 访问日志 */
  async getApiAccessLog(id: bigint): Promise<infra_api_access_log | null> {
    return this.prisma.client.infra_api_access_log.findFirst({ where: { id } });
  }

  /** 获得 API 访问日志分页 */
  async getApiAccessLogPage(
    reqVO: ApiAccessLogPageReqDto,
  ): Promise<PageResult<infra_api_access_log>> {
    const where = this.buildWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.infra_api_access_log.count({ where }),
      this.prisma.client.infra_api_access_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部 API 访问日志，用于导出 */
  async getApiAccessLogListByFilters(
    reqVO: ApiAccessLogPageReqDto,
  ): Promise<infra_api_access_log[]> {
    return this.prisma.client.infra_api_access_log.findMany({
      where: this.buildWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  private buildWhere(
    reqVO: ApiAccessLogPageReqDto,
  ): Prisma.infra_api_access_logWhereInput {
    const where: Prisma.infra_api_access_logWhereInput = {};
    if (reqVO.userId !== undefined && reqVO.userId !== null) {
      where.user_id = BigInt(reqVO.userId);
    }
    if (reqVO.userType !== undefined && reqVO.userType !== null) {
      where.user_type = reqVO.userType;
    }
    if (reqVO.applicationName) {
      where.application_name = { contains: reqVO.applicationName };
    }
    if (reqVO.requestUrl) {
      where.request_url = { contains: reqVO.requestUrl };
    }
    const beginTimeRange = parseDateTimeRange(reqVO.beginTime);
    if (beginTimeRange) {
      where.begin_time = { gte: beginTimeRange[0], lte: beginTimeRange[1] };
    }
    if (reqVO.duration !== undefined && reqVO.duration !== null) {
      where.duration = { gte: reqVO.duration };
    }
    if (reqVO.resultCode !== undefined && reqVO.resultCode !== null) {
      where.result_code = reqVO.resultCode;
    }
    return where;
  }
}

/**
 * API 错误日志 Service，对应芋道 ApiErrorLogServiceImpl。
 */
@Injectable()
export class ApiErrorLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得 API 错误日志 */
  async getApiErrorLog(id: bigint): Promise<infra_api_error_log | null> {
    return this.prisma.client.infra_api_error_log.findFirst({ where: { id } });
  }

  /** 获得 API 错误日志分页 */
  async getApiErrorLogPage(
    reqVO: ApiErrorLogPageReqDto,
  ): Promise<PageResult<infra_api_error_log>> {
    const where = this.buildWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.infra_api_error_log.count({ where }),
      this.prisma.client.infra_api_error_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部 API 错误日志，用于导出 */
  async getApiErrorLogListByFilters(
    reqVO: ApiErrorLogPageReqDto,
  ): Promise<infra_api_error_log[]> {
    return this.prisma.client.infra_api_error_log.findMany({
      where: this.buildWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 更新 API 错误日志的处理状态 */
  async updateApiErrorLogProcess(
    id: bigint,
    processStatus: number,
    processUserId: bigint | undefined,
  ): Promise<void> {
    const errorLog = await this.getApiErrorLog(id);
    if (!errorLog) {
      throw exception(InfraErrorCodeConstants.API_ERROR_LOG_NOT_FOUND);
    }
    if (errorLog.process_status !== ERROR_LOG_PROCESS_STATUS_INIT) {
      throw exception(InfraErrorCodeConstants.API_ERROR_LOG_PROCESSED);
    }
    await this.prisma.client.infra_api_error_log.updateMany({
      where: { id },
      data: {
        process_status: processStatus,
        process_user_id: processUserId !== undefined ? Number(processUserId) : 0,
        process_time: new Date(),
        update_time: new Date(),
      },
    });
  }

  private buildWhere(
    reqVO: ApiErrorLogPageReqDto,
  ): Prisma.infra_api_error_logWhereInput {
    const where: Prisma.infra_api_error_logWhereInput = {};
    if (reqVO.userId !== undefined && reqVO.userId !== null) {
      where.user_id = BigInt(reqVO.userId);
    }
    if (reqVO.userType !== undefined && reqVO.userType !== null) {
      where.user_type = reqVO.userType;
    }
    if (reqVO.applicationName) {
      where.application_name = { contains: reqVO.applicationName };
    }
    if (reqVO.requestUrl) {
      where.request_url = { contains: reqVO.requestUrl };
    }
    const exceptionTimeRange = parseDateTimeRange(reqVO.exceptionTime);
    if (exceptionTimeRange) {
      where.exception_time = {
        gte: exceptionTimeRange[0],
        lte: exceptionTimeRange[1],
      };
    }
    if (reqVO.processStatus !== undefined && reqVO.processStatus !== null) {
      where.process_status = reqVO.processStatus;
    }
    return where;
  }
}
