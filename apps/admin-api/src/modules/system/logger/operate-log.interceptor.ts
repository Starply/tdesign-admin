import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Observable, from, throwError } from 'rxjs';
import { catchError, concatMap, map, mergeMap } from 'rxjs/operators';

import { RequestContext } from '../../../common/context/request-context';
import {
  OPERATE_LOG_KEY,
  type OperateLogMetadata,
} from '../../../common/decorator/operate-log.decorator';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { CommonResult } from '../../../common/pojo/common-result';
import { stringifySensitive } from '../../../common/utils/mask.util';
import { OperateLogService } from './operate-log.service';

/** 操作内容最大长度，与 system_operate_log.action 的 varchar(2000) 对齐 */
const ACTION_MAX_LENGTH = 2000;

/** 从返回值中解析业务编号，对应芋道 @OperateLog 的 bizId 表达式 */
function resolveBizId(result: unknown): bigint {
  // 拦截器顺序在响应包装之后，需要先拆出 CommonResult.data
  const data = result instanceof CommonResult ? result.data : result;
  if (typeof data === 'bigint') {
    return data;
  }
  if (typeof data === 'number' && Number.isInteger(data)) {
    return BigInt(data);
  }
  if (typeof data === 'string' && /^-?\d+$/.test(data)) {
    return BigInt(data);
  }
  return 0n;
}

/**
 * 操作日志拦截器，对应芋道 `OperateLogAspect`：
 * 仅处理标记了 `@OperateLog` 的接口，成功与失败都会落库 `system_operate_log`。
 */
@Injectable()
export class OperateLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(OperateLogInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly operateLogService: OperateLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const metadata = this.reflector.getAllAndOverride<OperateLogMetadata | undefined>(
      OPERATE_LOG_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!metadata) {
      return next.handle();
    }
    const request = context.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      concatMap((data) => from(this.record(metadata, request, true, data)).pipe(map(() => data))),
      catchError((error: unknown) =>
        from(this.record(metadata, request, false, error)).pipe(
          mergeMap(() => throwError(() => error)),
        ),
      ),
    );
  }

  /** 写入操作日志；日志写入失败不影响业务请求 */
  private async record(
    metadata: OperateLogMetadata,
    request: Request,
    success: boolean,
    result: unknown,
  ): Promise<void> {
    try {
      const store = RequestContext.get();
      const loginUser = store?.loginUser;
      const action = stringifySensitive(
        { query: request.query, body: request.body },
        ACTION_MAX_LENGTH,
      );
      await this.operateLogService.createOperateLog({
        trace_id: store?.traceId ?? '',
        user_id: loginUser?.id ?? 0n,
        user_type: loginUser?.userType ?? UserTypeEnum.ADMIN,
        type: metadata.type,
        sub_type: metadata.action,
        biz_id: success ? resolveBizId(result) : 0n,
        action,
        success,
        extra: success
          ? ''
          : (result instanceof Error ? result.message : String(result)).slice(0, ACTION_MAX_LENGTH),
        request_method: request.method,
        request_url: request.originalUrl,
        user_ip: store?.ip ?? '',
        user_agent: store?.userAgent ?? '',
      });
    } catch (error) {
      this.logger.warn(
        `操作日志写入失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
