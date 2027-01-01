import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppConfiguration } from './configuration';

/** 类型安全的配置读取服务 */
@Injectable()
export class AppConfigService {
  private readonly config: AppConfiguration;

  constructor(configService: ConfigService) {
    this.config = {
      app: configService.getOrThrow<AppConfiguration['app']>('app'),
      database: configService.getOrThrow<AppConfiguration['database']>('database'),
      redis: configService.getOrThrow<AppConfiguration['redis']>('redis'),
      security: configService.getOrThrow<AppConfiguration['security']>('security'),
      tenant: configService.getOrThrow<AppConfiguration['tenant']>('tenant'),
      captcha: configService.getOrThrow<AppConfiguration['captcha']>('captcha'),
      sse: configService.getOrThrow<AppConfiguration['sse']>('sse'),
      websocket: configService.getOrThrow<AppConfiguration['websocket']>('websocket'),
      accessLog: configService.getOrThrow<AppConfiguration['accessLog']>('accessLog'),
      swagger: configService.getOrThrow<AppConfiguration['swagger']>('swagger'),
    };
  }

  get app(): AppConfiguration['app'] {
    return this.config.app;
  }

  get databaseUrl(): string {
    return this.config.database.url;
  }

  get redis(): AppConfiguration['redis'] {
    return this.config.redis;
  }

  get security(): AppConfiguration['security'] {
    return this.config.security;
  }

  get tenant(): AppConfiguration['tenant'] {
    return this.config.tenant;
  }

  get captchaEnabled(): boolean {
    return this.config.captcha.enabled;
  }

  get captcha(): AppConfiguration['captcha'] {
    return this.config.captcha;
  }

  get sse(): AppConfiguration['sse'] {
    return this.config.sse;
  }

  get websocketEnabled(): boolean {
    return this.config.websocket.enable;
  }

  get accessLog(): AppConfiguration['accessLog'] {
    return this.config.accessLog;
  }

  get swaggerEnabled(): boolean {
    return this.config.swagger.enabled;
  }

  get tenantEnabled(): boolean {
    return this.config.tenant.enable;
  }

  get mockEnable(): boolean {
    return this.config.security.mockEnable;
  }

  get mockSecret(): string {
    return this.config.security.mockSecret;
  }

  get tokenHeader(): string {
    return this.config.security.tokenHeader;
  }

  get tokenParameter(): string {
    return this.config.security.tokenParameter;
  }

  get permitAllUrls(): string[] {
    return this.config.security.permitAllUrls;
  }

  get tenantIgnoreUrls(): string[] {
    return this.config.tenant.ignoreUrls;
  }
}
