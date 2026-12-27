import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PermitAll } from '../../common/decorator/permit-all.decorator';
import { TenantIgnore } from '../../common/decorator/tenant-ignore.decorator';
import { AppConfigService } from '../../framework/config/app-config.service';
import { PrismaService } from '../../framework/prisma/prisma.service';
import { RedisService } from '../../framework/redis/redis.service';

@ApiTags('管理后台 - 健康检查')
@Controller('health')
export class HealthController {
  constructor(
    private readonly config: AppConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @PermitAll()
  @TenantIgnore()
  @ApiOperation({ summary: '服务健康检查' })
  async check() {
    const [mysql, redis] = await Promise.all([this.prisma.ping(), this.redis.ping()]);
    return {
      status: mysql && redis ? 'UP' : 'DEGRADED',
      app: this.config.app.name,
      version: this.config.app.version,
      env: this.config.app.env,
      timestamp: Date.now(),
      services: { mysql, redis },
    };
  }
}
