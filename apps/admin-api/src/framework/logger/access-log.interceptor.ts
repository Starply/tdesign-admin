import { CallHandler, ExecutionContext, HttpException, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, from, throwError } from 'rxjs';
import { catchError, concatMap, map, mergeMap } from 'rxjs/operators';

import { RequestContext } from '../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../common/exception/global-error-code.constants';
import { ServiceException } from '../../common/exception/service-exception';
import { ApiLogWriterService, type ApiLogResult } from './api-log-writer.service';

/** 解析异常对应的业务返回码，用于访问日志的 result_code */
function resolveResultCode(error: unknown): number {
  if (error instanceof ServiceException) {
    return error.code;
  }
  if (error instanceof HttpException) {
    return error.getStatus();
  }
  return GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code;
}

/**
 * 请求访问日志拦截器，对应芋道 `ApiAccessLogInterceptor`：
 * 1. 控制台输出一行访问日志，便于本地排查；
 * 2. 按开关与采样率落库 `infra_api_access_log`；
 * 3. 未捕获异常额外落库 `infra_api_error_log`。
 */
@Injectable()
export class AccessLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  constructor(private readonly apiLogWriter: ApiLogWriterService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const beginTime = new Date();

    return next.handle().pipe(
      concatMap((data) =>
        from(
          this.finish(request, response, beginTime, { resultCode: 0, resultMsg: '', error: null }),
        ).pipe(map(() => data)),
      ),
      catchError((error: unknown) =>
        from(
          this.finish(request, response, beginTime, {
            resultCode: resolveResultCode(error),
            resultMsg: error instanceof Error ? error.message : String(error),
            error,
          }),
        ).pipe(mergeMap(() => throwError(() => error))),
      ),
    );
  }

  /** 输出控制台日志并落库，日志异常不影响业务响应 */
  private async finish(
    request: Request,
    response: Response,
    beginTime: Date,
    result: ApiLogResult,
  ): Promise<void> {
    const duration = Date.now() - beginTime.getTime();
    const store = RequestContext.get();
    this.logger.log(
      `[${store?.traceId ?? '-'}] ${request.method} ${request.originalUrl} ${response.statusCode} ${duration}ms user=${store?.loginUser?.id.toString() ?? '-'} tenant=${store?.tenantId?.toString() ?? '-'}`,
    );
    await this.apiLogWriter.record(request, beginTime, duration, result);
  }
}
