import 'reflect-metadata';

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { requestContextMiddleware } from './common/middleware/request-context.middleware';
import { AppConfigService } from './framework/config/app-config.service';
import { WebSocketService } from './modules/infra/websocket/websocket.service';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const config = app.get(AppConfigService);

  // 请求上下文中间件需最先执行，保证 404 / 异常处理也能拿到 traceId、tenantId
  app.use(requestContextMiddleware);
  app.setGlobalPrefix(config.app.apiPrefix);
  app.enableCors({ origin: true, credentials: true });
  app.enableShutdownHooks();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  if (config.swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('芋道快速开发平台')
      .setDescription('tdesign-admin NestJS 后端接口文档')
      .setVersion(config.app.version)
      .addBearerAuth()
      .addSecurityRequirements('bearer')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    // 所有接口统一支持租户请求头，便于在 Swagger UI 中联调多租户接口
    const tenantHeader = {
      name: 'tenant-id',
      in: 'header',
      required: false,
      description: '租户编号，默认 1',
      schema: { type: 'string', default: '1' },
    };
    for (const pathItem of Object.values(document.paths)) {
      if (!pathItem) {
        continue;
      }
      for (const operation of Object.values(pathItem)) {
        if (!operation || typeof operation !== 'object' || !('responses' in operation)) {
          continue;
        }
        const op = operation as { parameters?: Array<Record<string, unknown>> };
        const parameters = op.parameters ?? [];
        if (
          !parameters.some(
            (parameter) => parameter.in === 'header' && parameter.name === 'tenant-id',
          )
        ) {
          parameters.push(tenantHeader);
        }
        op.parameters = parameters;
      }
    }
    SwaggerModule.setup('swagger-ui', app, document, {
      jsonDocumentUrl: 'v3/api-docs',
      swaggerOptions: { persistAuthorization: true },
    });
  }

  // 挂载 /infra/ws WebSocket 服务（原生 HTTP upgrade，不走全局 /admin-api 前缀）
  if (config.websocketEnabled) {
    app.get(WebSocketService).attach(app.getHttpServer());
  }
  await app.listen(config.app.port);
  logger.log(`admin-api 已启动：http://127.0.0.1:${config.app.port}/${config.app.apiPrefix}`);
  if (config.swaggerEnabled) {
    logger.log(`Swagger 文档：http://127.0.0.1:${config.app.port}/swagger-ui`);
  }
}

void bootstrap();
