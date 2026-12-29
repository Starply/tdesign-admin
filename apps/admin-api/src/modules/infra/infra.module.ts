import { Module } from '@nestjs/common';

import { SystemModule } from '../system/system.module';
import { ConfigController } from './config/config.controller';
import { ConfigService } from './config/config.service';
import { DataSourceConfigController } from './db/data-source-config.controller';
import { DataSourceConfigService } from './db/data-source-config.service';
import { FileConfigController } from './file/file-config.controller';
import { FileConfigService } from './file/file-config.service';
import { FileController } from './file/file.controller';
import { FileService } from './file/file.service';
import { FileStorageService } from './file/file-storage.service';
import { RedisController } from './redis/redis.controller';
import { SseController } from './sse/sse.controller';

/** Infra 模块：参数配置、文件、数据源、Redis 监控、SSE 等基础设施能力 */
@Module({
  imports: [SystemModule],
  controllers: [
    ConfigController,
    FileConfigController,
    FileController,
    DataSourceConfigController,
    RedisController,
    SseController,
  ],
  providers: [
    ConfigService,
    FileStorageService,
    FileConfigService,
    FileService,
    DataSourceConfigService,
  ],
})
export class InfraModule {}
