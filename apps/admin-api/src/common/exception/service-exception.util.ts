import { ErrorCode } from './error-code';
import { ServiceException } from './service-exception';

/** 使用错误码与自定义提示构建业务异常 */
export function exception0(code: number, message: string): ServiceException {
  return new ServiceException(code, message);
}

/**
 * 使用错误码构建业务异常，支持 `{}` 占位符替换。
 * 例如：`exception(ErrorMessage.USER_NOT_EXISTS, username)`
 */
export function exception(errorCode: ErrorCode, ...params: unknown[]): ServiceException {
  let index = 0;
  const message = errorCode.msg.replace(/\{\}/g, () => {
    const value = params[index++];
    return value === undefined || value === null ? '' : String(value);
  });
  return new ServiceException(errorCode.code, message);
}
