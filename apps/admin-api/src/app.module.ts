import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';

import { AllExceptionsFilter } from './common/filter/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptor/transform.interceptor';
import configuration from './framework/config/configuration';
import { FrameworkModule } from './framework/framework.module';
import { AccessLogInterceptor } from './framework/logger/access-log.interceptor';
import { AuthGuard } from './framework/security/auth.guard';
import { TenantGuard } from './framework/tenant/tenant.guard';
import { HealthModule } from './modules/health/health.module';
import { InfraModule } from './modules/infra/infra.module';
import { DataPermissionGuard } from './modules/system/permission/data-permission.guard';
import { PermissionGuard } from './modules/system/permission/permission.guard';
import { OperateLogInterceptor } from './modules/system/logger/operate-log.interceptor';
import { SystemModule } from './modules/system/system.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      envFilePath: ['.env.local', '.env'],
    }),
    FrameworkModule,
    HealthModule,
    SystemModule,
    InfraModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: AccessLogInterceptor },
    { provide: APP_INTERCEPTOR, useClass: OperateLogInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: DataPermissionGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
  ],
})
export class AppModule {}
