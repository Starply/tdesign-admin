import 'reflect-metadata';

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { requestContextMiddleware } from './common/middleware/request-context.middleware';
import { AppConfigService } from './framework/config/app-config.service';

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
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('swagger-ui', app, document, {
      jsonDocumentUrl: 'v3/api-docs',
    });
  }

  await app.listen(config.app.port);
  logger.log(`admin-api 已启动：http://127.0.0.1:${config.app.port}/${config.app.apiPrefix}`);
  if (config.swaggerEnabled) {
    logger.log(`Swagger 文档：http://127.0.0.1:${config.app.port}/swagger-ui`);
  }
}

void bootstrap();
