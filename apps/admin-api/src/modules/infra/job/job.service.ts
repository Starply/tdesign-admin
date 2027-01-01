import { Injectable } from '@nestjs/common';
import type { Prisma, infra_job, infra_job_log } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import { parseDateTimeValue } from '../../system/utils/system.util';
import { getNextCronTimes, isValidCronExpression } from './cron.util';
import {
  JOB_STATUS_INIT,
  JOB_STATUS_NORMAL,
  JOB_STATUS_STOP,
} from './job.constants';
import { JobHandlerRegistry } from './job-handler.registry';
import { JobSchedulerService } from './job-scheduler.service';
import type { JobLogPageReqDto, JobPageReqDto, JobSaveReqDto } from './job.dto';

/**
 * 定时任务 Service，对应芋道 JobServiceImpl + JobLogServiceImpl。
 * 任务配置通过 JobSchedulerService 实时进入调度器，执行结果写入 infra_job_log。
 */
@Injectable()
export class JobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: JobSchedulerService,
    private readonly registry: JobHandlerRegistry,
  ) {}

  /** 创建定时任务 */
  async createJob(reqVO: JobSaveReqDto): Promise<bigint> {
    this.validateCronExpression(reqVO.cronExpression);
    this.validateHandlerName(reqVO.handlerName);
    const existing = await this.prisma.client.infra_job.findFirst({
      where: { handler_name: reqVO.handlerName },
    });
    if (existing) {
      throw exception(InfraErrorCodeConstants.JOB_HANDLER_EXISTS);
    }
    const created = await this.prisma.client.infra_job.create({
      data: {
        name: reqVO.name,
        status: JOB_STATUS_INIT,
        handler_name: reqVO.handlerName,
        handler_param: reqVO.handlerParam ?? null,
        cron_expression: reqVO.cronExpression,
        retry_count: reqVO.retryCount ?? 0,
        retry_interval: reqVO.retryInterval ?? 0,
        monitor_timeout: reqVO.monitorTimeout ?? 0,
      },
    });
    // 对齐 Java：任务加入调度器后状态更新为开启
    const updated = await this.prisma.client.infra_job.updateMany({
      where: { id: created.id },
      data: { status: JOB_STATUS_NORMAL, update_time: new Date() },
    });
    if (updated.count > 0) {
      await this.scheduler.sync();
    }
    return created.id;
  }

  /** 修改定时任务 */
  async updateJob(reqVO: JobSaveReqDto): Promise<void> {
    this.validateCronExpression(reqVO.cronExpression);
    this.validateHandlerName(reqVO.handlerName);
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    const job = await this.validateJobExists(id);
    if (job.status !== JOB_STATUS_NORMAL) {
      throw exception(InfraErrorCodeConstants.JOB_UPDATE_ONLY_NORMAL_STATUS);
    }
    await this.prisma.client.infra_job.updateMany({
      where: { id: job.id },
      data: {
        name: reqVO.name,
        handler_name: reqVO.handlerName,
        handler_param: reqVO.handlerParam ?? null,
        cron_expression: reqVO.cronExpression,
        retry_count: reqVO.retryCount ?? 0,
        retry_interval: reqVO.retryInterval ?? 0,
        monitor_timeout: reqVO.monitorTimeout ?? 0,
        update_time: new Date(),
      },
    });
    // CRON / 处理器变化后需要重建调度
    await this.scheduler.sync();
  }

  /** 修改定时任务状态 */
  async updateJobStatus(id: bigint, status: number): Promise<void> {
    if (status !== JOB_STATUS_NORMAL && status !== JOB_STATUS_STOP) {
      throw exception(InfraErrorCodeConstants.JOB_CHANGE_STATUS_INVALID);
    }
    const job = await this.validateJobExists(id);
    if (job.status === status) {
      throw exception(InfraErrorCodeConstants.JOB_CHANGE_STATUS_EQUALS);
    }
    await this.prisma.client.infra_job.updateMany({
      where: { id },
      data: { status, update_time: new Date() },
    });
    if (status === JOB_STATUS_NORMAL) {
      this.validateHandlerName(job.handler_name);
      this.scheduler.schedule({ ...job, status });
    } else {
      this.scheduler.unschedule(id);
    }
  }

  /** 手动触发一次定时任务，执行结束后写入执行日志 */
  async triggerJob(id: bigint): Promise<void> {
    const job = await this.validateJobExists(id);
    await this.scheduler.trigger(job);
  }

  /** 同步定时任务到调度器，重建全部任务的调度 */
  async syncJob(): Promise<void> {
    await this.scheduler.sync();
  }

  /** 删除定时任务 */
  async deleteJob(id: bigint): Promise<void> {
    await this.validateJobExists(id);
    await this.prisma.client.infra_job.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    this.scheduler.unschedule(id);
  }

  /** 批量删除定时任务 */
  async deleteJobList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.infra_job.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    for (const id of ids) {
      this.scheduler.unschedule(id);
    }
  }

  /** 获得定时任务 */
  async getJob(id: bigint): Promise<infra_job | null> {
    return this.prisma.client.infra_job.findFirst({ where: { id } });
  }

  /** 获得定时任务分页 */
  async getJobPage(reqVO: JobPageReqDto): Promise<PageResult<infra_job>> {
    const where = this.buildJobWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.infra_job.count({ where }),
      this.prisma.client.infra_job.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部定时任务，用于导出 */
  async getJobListByFilters(reqVO: JobPageReqDto): Promise<infra_job[]> {
    return this.prisma.client.infra_job.findMany({
      where: this.buildJobWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 获得定时任务下次执行时间 */
  async getNextTimes(id: bigint, count = 5): Promise<Date[]> {
    const job = await this.validateJobExists(id);
    const size = Number.isFinite(count) ? Math.min(Math.max(Math.trunc(count), 1), 100) : 5;
    return getNextCronTimes(job.cron_expression, size);
  }

  /** 获得任务日志 */
  async getJobLog(id: bigint): Promise<infra_job_log | null> {
    return this.prisma.client.infra_job_log.findFirst({ where: { id } });
  }

  /** 获得任务日志分页 */
  async getJobLogPage(reqVO: JobLogPageReqDto): Promise<PageResult<infra_job_log>> {
    const where = this.buildJobLogWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.infra_job_log.count({ where }),
      this.prisma.client.infra_job_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部任务日志，用于导出 */
  async getJobLogListByFilters(reqVO: JobLogPageReqDto): Promise<infra_job_log[]> {
    return this.prisma.client.infra_job_log.findMany({
      where: this.buildJobLogWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  private buildJobWhere(reqVO: JobPageReqDto): Prisma.infra_jobWhereInput {
    const where: Prisma.infra_jobWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.handlerName) {
      where.handler_name = { contains: reqVO.handlerName };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    return where;
  }

  private buildJobLogWhere(reqVO: JobLogPageReqDto): Prisma.infra_job_logWhereInput {
    const where: Prisma.infra_job_logWhereInput = {};
    if (reqVO.jobId !== undefined && reqVO.jobId !== null) {
      where.job_id = BigInt(reqVO.jobId);
    }
    if (reqVO.handlerName) {
      where.handler_name = { contains: reqVO.handlerName };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const beginTime = parseDateTimeValue(reqVO.beginTime);
    const endTime = parseDateTimeValue(reqVO.endTime);
    if (beginTime || endTime) {
      where.begin_time = {};
      if (beginTime) {
        where.begin_time.gte = beginTime;
      }
      if (endTime) {
        where.begin_time.lte = endTime;
      }
    }
    return where;
  }

  private async validateJobExists(id: bigint | null): Promise<infra_job> {
    if (id === null) {
      throw exception(InfraErrorCodeConstants.JOB_NOT_EXISTS);
    }
    const job = await this.prisma.client.infra_job.findFirst({ where: { id } });
    if (!job) {
      throw exception(InfraErrorCodeConstants.JOB_NOT_EXISTS);
    }
    return job;
  }

  private validateCronExpression(cronExpression: string): void {
    if (!isValidCronExpression(cronExpression)) {
      throw exception(InfraErrorCodeConstants.JOB_CRON_EXPRESSION_VALID);
    }
  }

  /** 校验处理器已在 Nest 端注册，避免创建永远不会执行的任务 */
  private validateHandlerName(handlerName: string): void {
    if (!this.registry.has(handlerName)) {
      throw exception(InfraErrorCodeConstants.JOB_HANDLER_BEAN_NOT_EXISTS);
    }
  }
}
