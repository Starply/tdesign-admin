import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { PRE_AUTHORIZE_KEY } from '../../../common/decorator/pre-authorize.decorator';
import { RequestContext } from '../../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { PermissionService } from './permission.service';

/**
 * 操作权限守卫，对应芋道 Spring Security 的 @PreAuthorize("@ss.hasPermission(...)")：
 * 登录用户缺少接口要求的任意权限时返回 403「没有该操作权限」。
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissionService: PermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissions = this.reflector.getAllAndOverride<string[]>(PRE_AUTHORIZE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!permissions || permissions.length === 0) {
      return true;
    }
    const userId = RequestContext.getLoginUserId();
    if (userId === undefined) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    const hasPermission = await this.permissionService.hasAnyPermissions(userId, ...permissions);
    if (!hasPermission) {
      throw new ServiceException(
        GlobalErrorCodeConstants.FORBIDDEN.code,
        GlobalErrorCodeConstants.FORBIDDEN.msg,
      );
    }
    return true;
  }
}
