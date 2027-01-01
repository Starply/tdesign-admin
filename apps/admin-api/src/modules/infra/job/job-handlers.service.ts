import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '../../../framework/prisma/prisma.service';
import { formatDateTime } from '../../system/utils/system.util';
import { JobHandlerRegistry } from './job-handler.registry';

/**
 * 内置定时任务处理器，对应芋道各模块的 JobHandler 实现。
 * 只注册当前 Nest 端已迁移能力的处理器，其余 Java 业务任务在调度时会被跳过。
 */
@Injectable()
export class JobHandlersService implements OnModuleInit {
  private readonly logger = new Logger(JobHandlersService.name);

  constructor(
    private readonly registry: JobHandlerRegistry,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    // 演示任务：用于验证调度、手动触发与日志记录链路
    this.registry.register('demoJob', (handlerParam) => {
      const param = handlerParam ? `参数「${handlerParam}」` : '无参数';
      return `演示任务执行成功（${param}），执行时间 ${formatDateTime(new Date())}`;
    });

    // 清理过期令牌：删除已过期的访问令牌与刷新令牌
    this.registry.register('cleanExpiredTokenJob', async () => {
      const now = new Date();
      const accessTokens = await this.prisma.client.system_oauth2_access_token.deleteMany({
        where: { expires_time: { lt: now } },
      });
      const refreshTokens = await this.prisma.client.system_oauth2_refresh_token.deleteMany({
        where: { expires_time: { lt: now } },
      });
      return `清理过期访问令牌 ${accessTokens.count} 条、刷新令牌 ${refreshTokens.count} 条`;
    });

    this.logger.log(`[onModuleInit][已注册定时任务处理器：${this.registry.names().join(', ')}]`);
  }
}
