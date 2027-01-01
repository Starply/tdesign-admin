import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { infra_job } from '@prisma/client';

import {
  createRequestContextStore,
  RequestContext,
} from '../../../common/context/request-context';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import {
  JOB_LOG_STATUS_FAILURE,
  JOB_LOG_STATUS_RUNNING,
  JOB_LOG_STATUS_SUCCESS,
  JOB_STATUS_NORMAL,
} from './job.constants';
import { getNextCronTimes } from './cron.util';
import { JobHandlerRegistry, type JobHandlerFn } from './job-handler.registry';

/** 单次执行结果 */
interface JobExecuteResult {
  success: boolean;
  result: string;
}

/**
 * 定时任务调度器，对应芋道基于 Quartz 的 JobService + JobHandlerInvoker。
 * - 复用 `cron.util` 解析 Quartz CRON 表达式并按下次执行时间设置定时器；
 * - 执行前后写入 `infra_job_log`，记录真实的开始/结束时间、耗时与结果；
 * - 支持重试次数/间隔、监控超时与同一任务串行执行。
 */
@Injectable()
export class JobSchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobSchedulerService.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly running = new Set<string>();
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: JobHandlerRegistry,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.sync();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    this.clearTimers();
  }

  /** 重新加载全部开启状态的任务并重建调度，对应 JobService.syncJob */
  async sync(): Promise<void> {
    if (this.stopped) {
      return;
    }
    this.clearTimers();
    const jobs = await this.prisma.client.infra_job.findMany({
      where: { status: JOB_STATUS_NORMAL },
    });
    const skipped: string[] = [];
    for (const job of jobs) {
      if (!this.schedule(job)) {
        skipped.push(job.handler_name);
      }
    }
    this.logger.log(
      `[sync][已调度 ${jobs.length - skipped.length} 个任务，跳过 ${skipped.length} 个]`,
    );
    if (skipped.length > 0) {
      this.logger.warn(
        `[sync][以下任务的处理器尚未在 Nest 端注册，已跳过调度：${[...new Set(skipped)].join(', ')}]`,
      );
    }
  }

  /** 调度单个任务；处理器未注册或 CRON 无法计算下次时间时返回 false */
  schedule(job: infra_job): boolean {
    this.unschedule(job.id);
    if (this.stopped || job.status !== JOB_STATUS_NORMAL) {
      return false;
    }
    if (!this.registry.has(job.handler_name)) {
      return false;
    }
    const [next] = getNextCronTimes(job.cron_expression, 1, new Date());
    if (!next) {
      this.logger.warn(
        `[schedule][任务(${job.id}) 的 CRON 表达式无法计算出下次执行时间：${job.cron_expression}]`,
      );
      return false;
    }
    const delay = Math.max(next.getTime() - Date.now(), 0);
    const timer = setTimeout(() => {
      this.timers.delete(this.buildKey(job.id));
      void this.fire(job.id);
    }, delay);
    // 定时器不阻止进程退出
    timer.unref();
    this.timers.set(this.buildKey(job.id), timer);
    return true;
  }

  /** 取消单个任务的调度 */
  unschedule(jobId: bigint): void {
    const key = this.buildKey(jobId);
    const timer = this.timers.get(key);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(key);
    }
  }

  /** 手动触发一次任务，等待执行结束后返回，便于页面立即看到日志结果 */
  async trigger(job: infra_job): Promise<void> {
    await this.execute(job);
  }

  /** 判断任务当前是否在运行中 */
  isRunning(jobId: bigint): boolean {
    return this.running.has(this.buildKey(jobId));
  }

  /** 定时到点后的执行入口：重新加载任务配置，执行结束后计算下一次执行时间 */
  private async fire(jobId: bigint): Promise<void> {
    if (this.stopped) {
      return;
    }
    const job = await this.prisma.client.infra_job.findFirst({
      where: { id: jobId, status: JOB_STATUS_NORMAL },
    });
    if (!job) {
      this.unschedule(jobId);
      return;
    }
    try {
      await this.execute(job);
    } catch (error) {
      this.logger.error(
        `[fire][任务(${jobId}) 执行异常：${error instanceof Error ? error.message : String(error)}]`,
      );
    } finally {
      // 执行完成后重新计算下一次执行时间，避免任务被并发触发时错乱
      this.schedule(job);
    }
  }

  /** 执行任务并写入任务日志 */
  private async execute(job: infra_job): Promise<void> {
    const key = this.buildKey(job.id);
    if (this.running.has(key)) {
      this.logger.warn(`[execute][任务(${job.id}) 上一次执行尚未结束，本次跳过]`);
      return;
    }
    this.running.add(key);
    const beginTime = new Date();
    let logId: bigint | null = null;
    try {
      const executeIndex =
        (await this.prisma.client.infra_job_log.count({ where: { job_id: job.id } })) + 1;
      const log = await this.prisma.client.infra_job_log.create({
        data: {
          job_id: job.id,
          handler_name: job.handler_name,
          handler_param: job.handler_param,
          execute_index: executeIndex,
          begin_time: beginTime,
          status: JOB_LOG_STATUS_RUNNING,
          result: '',
        },
      });
      logId = log.id;

      const handler = this.registry.get(job.handler_name);
      const outcome = await this.runWithContext(job, handler, beginTime);
      const endTime = new Date();
      await this.prisma.client.infra_job_log.updateMany({
        where: { id: log.id },
        data: {
          end_time: endTime,
          duration: Math.max(endTime.getTime() - beginTime.getTime(), 1),
          status: outcome.success ? JOB_LOG_STATUS_SUCCESS : JOB_LOG_STATUS_FAILURE,
          result: outcome.result.slice(0, 4000),
        },
      });
      this.logger.log(
        `[execute][任务(${job.id}) ${outcome.success ? '执行成功' : '执行失败'}：${outcome.result}]`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`[execute][任务(${job.id}) 记录日志失败：${message}]`);
      if (logId !== null) {
        await this.prisma.client.infra_job_log
          .updateMany({
            where: { id: logId },
            data: {
              end_time: new Date(),
              status: JOB_LOG_STATUS_FAILURE,
              result: message.slice(0, 4000),
            },
          })
          .catch(() => undefined);
      }
    } finally {
      this.running.delete(key);
    }
  }

  /** 在任务上下文中执行处理器，支持重试与监控超时 */
  private async runWithContext(
    job: infra_job,
    handler: JobHandlerFn | undefined,
    beginTime: Date,
  ): Promise<JobExecuteResult> {
    if (!handler) {
      return { success: false, result: `处理器(${job.handler_name}) 尚未在 Nest 端注册` };
    }
    const store = createRequestContextStore({
      traceId: `job-${job.id}-${beginTime.getTime()}`,
      method: 'JOB',
      url: `/infra/job/${job.id}`,
      startTime: beginTime.getTime(),
    });
    return RequestContext.run(store, () => this.runWithRetry(job, handler));
  }

  /** 按 retry_count / retry_interval 重试执行，间隔单位为毫秒 */
  private async runWithRetry(
    job: infra_job,
    handler: JobHandlerFn,
  ): Promise<JobExecuteResult> {
    const attempts = Math.max(job.retry_count, 0) + 1;
    let lastError = '';
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        const output = await this.runWithTimeout(handler, job);
        return { success: true, result: output === '' ? '执行成功' : output };
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `[runWithRetry][任务(${job.id}) 第 ${attempt}/${attempts} 次执行失败：${lastError}]`,
        );
        if (attempt < attempts && job.retry_interval > 0) {
          await new Promise((resolve) => setTimeout(resolve, job.retry_interval));
        }
      }
    }
    return { success: false, result: lastError || '执行失败' };
  }

  /** 按 monitor_timeout 限制单次执行时长，0 表示不限制 */
  private async runWithTimeout(handler: JobHandlerFn, job: infra_job): Promise<string> {
    if (job.monitor_timeout <= 0) {
      return handler(job.handler_param);
    }
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error(`执行超时（${job.monitor_timeout} 毫秒）`)),
        job.monitor_timeout,
      );
      timer.unref();
    });
    try {
      return await Promise.race([Promise.resolve(handler(job.handler_param)), timeout]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  private clearTimers(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }

  private buildKey(jobId: bigint): string {
    return jobId.toString();
  }
}
