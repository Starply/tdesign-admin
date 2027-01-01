import { Global, Module } from '@nestjs/common';

import { AppConfigService } from './config/app-config.service';
import { ApiLogWriterService } from './logger/api-log-writer.service';
import { PrismaModule } from './prisma/prisma.module';
import { RealtimeService } from './realtime/realtime.service';
import { RedisModule } from './redis/redis.module';
import { TokenService } from './security/token.service';

/** 基础设施模块：配置、数据库、Redis、令牌服务、API 日志落库、实时会话注册表，全局可用 */
@Global()
@Module({
  imports: [PrismaModule, RedisModule],
  providers: [AppConfigService, TokenService, ApiLogWriterService, RealtimeService],
  exports: [
    AppConfigService,
    PrismaModule,
    RedisModule,
    TokenService,
    ApiLogWriterService,
    RealtimeService,
  ],
})
export class FrameworkModule {}
