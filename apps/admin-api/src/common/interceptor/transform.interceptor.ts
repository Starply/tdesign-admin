import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { CommonResult } from '../pojo/common-result';
import { normalizeJsonValue } from '../utils/serialization.util';

/** 判断是否为需要原样透传的响应（文件流等） */
function isRawResponse(value: unknown): boolean {
  return value instanceof StreamableFile || Buffer.isBuffer(value);
}

/**
 * 统一响应拦截器：将 Controller 返回值包装成芋道约定的 `{ code, msg, data }`。
 * - 已是 CommonResult 时直接透传并做 JSON 兼容转换；
 * - BigInt / Date / Decimal 统一转换为芋道 Jackson 对应的格式。
 */
@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    return next.handle().pipe(
      map((data) => {
        if (isRawResponse(data)) {
          return data;
        }
        if (data instanceof CommonResult) {
          return CommonResult.success(normalizeJsonValue(data.data)) as unknown as CommonResult;
        }
        return CommonResult.success(normalizeJsonValue(data ?? null));
      }),
    );
  }
}
