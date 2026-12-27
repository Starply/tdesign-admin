import { Global, Module } from '@nestjs/common';

import { AppConfigService } from './config/app-config.service';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { TokenService } from './security/token.service';

/** 基础设施模块：配置、数据库、Redis、令牌服务，全局可用 */
@Global()
@Module({
  imports: [PrismaModule, RedisModule],
  providers: [AppConfigService, TokenService],
  exports: [AppConfigService, PrismaModule, RedisModule, TokenService],
})
export class FrameworkModule {}
