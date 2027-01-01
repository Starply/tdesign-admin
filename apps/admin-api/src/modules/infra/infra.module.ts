import { Module } from '@nestjs/common';

import { SystemModule } from '../system/system.module';
import { CodegenController } from './codegen/codegen.controller';
import { CodegenService } from './codegen/codegen.service';
import { ConfigController } from './config/config.controller';
import { ConfigService } from './config/config.service';
import { DataSourceConfigController } from './db/data-source-config.controller';
import { DataSourceConfigService } from './db/data-source-config.service';
import { FileConfigController } from './file/file-config.controller';
import { FileConfigService } from './file/file-config.service';
import { FileController } from './file/file.controller';
import { FileService } from './file/file.service';
import { FileStorageService } from './file/file-storage.service';
import { JobLogController } from './job/job-log.controller';
import { JobController } from './job/job.controller';
import { JobHandlerRegistry } from './job/job-handler.registry';
import { JobHandlersService } from './job/job-handlers.service';
import { JobSchedulerService } from './job/job-scheduler.service';
import { JobService } from './job/job.service';
import { ApiAccessLogController } from './logger/api-access-log.controller';
import { ApiErrorLogController } from './logger/api-error-log.controller';
import { ApiAccessLogService, ApiErrorLogService } from './logger/api-log.service';
import { RedisController } from './redis/redis.controller';
import { SseController } from './sse/sse.controller';
import { SseService } from './sse/sse.service';
import { WebSocketService } from './websocket/websocket.service';

/** Infra 模块：参数配置、文件、数据源、定时任务、日志、代码生成、WebSocket、Redis 监控、SSE 等基础设施能力 */
@Module({
  imports: [SystemModule],
  controllers: [
    ConfigController,
    FileConfigController,
    FileController,
    DataSourceConfigController,
    JobController,
    JobLogController,
    ApiAccessLogController,
    ApiErrorLogController,
    CodegenController,
    RedisController,
    SseController,
  ],
  providers: [
    ConfigService,
    FileStorageService,
    FileConfigService,
    FileService,
    DataSourceConfigService,
    JobHandlerRegistry,
    JobHandlersService,
    JobSchedulerService,
    JobService,
    ApiAccessLogService,
    ApiErrorLogService,
    CodegenService,
    SseService,
    WebSocketService,
  ],
  exports: [WebSocketService, SseService],
})
export class InfraModule {}
