import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { AppConfigService } from '../config/app-config.service';
import { createPrismaClient, type ScopedPrismaClient } from './tenant-scope';

/**
 * Prisma 数据访问服务。
 * 通过 `prisma.client` 访问带有多租户与逻辑删除作用域的 Prisma Client。
 */
@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  readonly client: ScopedPrismaClient;

  constructor(config: AppConfigService) {
    this.client = createPrismaClient(
      { datasourceUrl: config.databaseUrl },
      config.tenantEnabled,
    );
  }

  async onModuleInit(): Promise<void> {
    await this.client.$connect();
    this.logger.log('MySQL 连接成功');
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }

  /** 校验数据库连接是否可用 */
  async ping(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error(`MySQL 健康检查失败：${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }
}
