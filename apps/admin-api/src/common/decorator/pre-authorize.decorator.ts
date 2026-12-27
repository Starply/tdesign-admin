import { SetMetadata } from '@nestjs/common';

export const PRE_AUTHORIZE_KEY = 'security:pre-authorize';

/**
 * 标记接口需要的操作权限，等价于芋道 `@PreAuthorize("@ss.hasPermission('system:user:query')")`。
 * 支持传入多个权限，满足任意一个即放行。
 */
export const PreAuthorize = (...permissions: string[]): MethodDecorator & ClassDecorator =>
  SetMetadata(PRE_AUTHORIZE_KEY, permissions);
