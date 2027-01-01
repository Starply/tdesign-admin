import { SetMetadata } from '@nestjs/common';

/** 操作日志元数据键 */
export const OPERATE_LOG_KEY = 'operate-log';

/** 操作日志元数据 */
export interface OperateLogMetadata {
  /** 操作模块类型，写入 `system_operate_log.type`，对应页面「操作模块」列 */
  type: string;
  /** 操作名，写入 `system_operate_log.sub_type`，对应页面「操作名」列 */
  action: string;
}

/**
 * 操作日志注解，对应芋道 `@OperateLog`。
 * 标记在写操作方法上后，由 `OperateLogInterceptor` 记录操作人、租户、模块、操作名、
 * 请求参数、请求地址、IP、UA 与执行结果，写入 `system_operate_log`。
 *
 * 用法：`@OperateLog('用户管理', '新增用户')`。
 */
export const OperateLog = (type: string, action: string): MethodDecorator =>
  SetMetadata(OPERATE_LOG_KEY, { type, action } satisfies OperateLogMetadata);
