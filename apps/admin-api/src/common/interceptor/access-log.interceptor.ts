import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';

import { RequestContext } from '../context/request-context';

/** 请求访问日志拦截器，对应芋道 ApiAccessLog 的轻量实现（暂不落库） */
@Injectable()
export class AccessLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const store = RequestContext.get();
    const startedAt = Date.now();

    return next.handle().pipe(
      finalize(() => {
        const duration = Date.now() - startedAt;
        const userId = store?.loginUser?.id.toString() ?? '-';
        const tenantId = store?.tenantId?.toString() ?? '-';
        this.logger.log(
          `[${store?.traceId ?? '-'}] ${request.method} ${request.originalUrl} ${response.statusCode} ${duration}ms user=${userId} tenant=${tenantId}`,
        );
      }),
    );
  }
}
