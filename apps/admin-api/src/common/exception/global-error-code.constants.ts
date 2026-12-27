import { ErrorCode } from './error-code';

/**
 * 全局错误码，与芋道 GlobalErrorCodeConstants 保持一致。
 * 0 - 999 为系统异常编码保留；业务错误码使用 1 000 000 000 起。
 */
export const GlobalErrorCodeConstants = {
  SUCCESS: new ErrorCode(0, '成功'),

  // ========== 客户端错误段 ==========
  BAD_REQUEST: new ErrorCode(400, '请求参数不正确'),
  UNAUTHORIZED: new ErrorCode(401, '账号未登录'),
  FORBIDDEN: new ErrorCode(403, '没有该操作权限'),
  NOT_FOUND: new ErrorCode(404, '请求未找到'),
  METHOD_NOT_ALLOWED: new ErrorCode(405, '请求方法不正确'),
  LOCKED: new ErrorCode(423, '请求失败，请稍后重试'),
  TOO_MANY_REQUESTS: new ErrorCode(429, '请求过于频繁，请稍后重试'),

  // ========== 服务端错误段 ==========
  INTERNAL_SERVER_ERROR: new ErrorCode(500, '系统异常'),
  NOT_IMPLEMENTED: new ErrorCode(501, '功能未实现/未开启'),
  ERROR_CONFIGURATION: new ErrorCode(502, '错误的配置项'),

  // ========== 自定义错误段 ==========
  REPEATED_REQUESTS: new ErrorCode(900, '重复请求，请稍后重试'),
  DEMO_DENY: new ErrorCode(901, '演示模式，禁止写操作'),

  UNKNOWN: new ErrorCode(999, '未知错误'),
} as const;
