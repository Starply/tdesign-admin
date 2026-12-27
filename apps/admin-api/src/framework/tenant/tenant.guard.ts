import { CanActivate, ExecutionContext, Injectable, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { TENANT_IGNORE_KEY } from '../../common/decorator/tenant-ignore.decorator';
import { RequestContext } from '../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../common/exception/global-error-code.constants';
import { ServiceException } from '../../common/exception/service-exception';
import { exception0 } from '../../common/exception/service-exception.util';
import { matchAnyAntPattern } from '../../common/utils/ant-path.util';
import { AppConfigService } from '../config/app-config.service';
import { TenantValidator } from './tenant-validator';

/**
 * 多租户守卫，对应芋道 TenantSecurityWebFilter：
 * 1. 已登录用户未传 tenant-id 时回填登录用户的租户；传了则校验是否越权；
 * 2. @TenantIgnore 或配置忽略的 URL 允许不传 tenant-id，并关闭租户过滤；
 * 3. 其余接口未传 tenant-id 返回 400；
 * 4. 非忽略租户的请求，校验租户是否合法（存在、开启、未过期）。
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AppConfigService,
    @Optional() private readonly tenantValidator?: TenantValidator,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!this.config.tenantEnabled) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request>();
    const store = RequestContext.get();
    if (!store) {
      throw new ServiceException(
        GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code,
        GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.msg,
      );
    }

    const ignoreTenant = this.isIgnoreTenant(context, request);
    let tenantId = store.tenantId;
    const loginUser = store.loginUser;
    if (loginUser) {
      if (tenantId === undefined) {
        tenantId = loginUser.tenantId;
        store.tenantId = tenantId;
      } else if (loginUser.tenantId !== undefined && loginUser.tenantId !== tenantId) {
        throw exception0(GlobalErrorCodeConstants.FORBIDDEN.code, '您无权访问该租户的数据');
      }
    }

    if (ignoreTenant) {
      if (tenantId === undefined) {
        store.ignoreTenant = true;
      }
      return true;
    }
    if (tenantId === undefined) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, '请求的租户标识未传递，请进行排查');
    }
    if (this.tenantValidator) {
      await this.tenantValidator.validTenant(tenantId);
    }
    return true;
  }

  private isIgnoreTenant(context: ExecutionContext, request: Request): boolean {
    const ignore = this.reflector.getAllAndOverride<boolean>(TENANT_IGNORE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (ignore) {
      return true;
    }
    return (
      this.config.tenantIgnoreUrls.length > 0 &&
      matchAnyAntPattern(this.config.tenantIgnoreUrls, request.originalUrl)
    );
  }
}
