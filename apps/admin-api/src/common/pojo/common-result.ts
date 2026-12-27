import { ErrorCode } from '../exception/error-code';
import { GlobalErrorCodeConstants } from '../exception/global-error-code.constants';

/**
 * 通用返回，与芋道 CommonResult 对齐。
 * 成功：{ code: 0, msg: "", data: ... }
 * 失败：{ code: 错误码, msg: 错误提示, data: null }
 */
export class CommonResult<T = unknown> {
  private constructor(
    public readonly code: number,
    public readonly msg: string,
    public readonly data: T | null,
  ) {}

  static success<T = unknown>(data: T | null = null): CommonResult<T> {
    return new CommonResult<T>(GlobalErrorCodeConstants.SUCCESS.code, '', data);
  }

  static error<T = unknown>(errorCodeOrCode: ErrorCode | number, message?: string): CommonResult<T> {
    if (typeof errorCodeOrCode === 'number') {
      return new CommonResult<T>(errorCodeOrCode, message ?? '', null);
    }
    return new CommonResult<T>(errorCodeOrCode.code, errorCodeOrCode.msg, null);
  }

  static isSuccess(result: Pick<CommonResult, 'code'>): boolean {
    return result.code === GlobalErrorCodeConstants.SUCCESS.code;
  }
}
