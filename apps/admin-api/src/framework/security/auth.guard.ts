import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { PERMIT_ALL_KEY } from '../../common/decorator/permit-all.decorator';
import { RequestContext } from '../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../common/exception/global-error-code.constants';
import { ServiceException } from '../../common/exception/service-exception';
import { matchAnyAntPattern } from '../../common/utils/ant-path.util';
import { AppConfigService } from '../config/app-config.service';
import { TokenService } from './token.service';

/**
 * 认证守卫，对应芋道 Spring Security 的 TokenAuthenticationFilter + 认证拦截：
 * 1. 解析并校验令牌，写入 RequestContext.loginUser；
 * 2. @PermitAll 或配置 permit-all URL 的接口允许匿名访问；
 * 3. 其余接口未登录时返回 401「账号未登录」。
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenService: TokenService,
    private readonly config: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const loginUser = await this.tokenService.resolveLoginUser(request);
    if (loginUser) {
      RequestContext.setLoginUser(loginUser);
    }
    if (this.isPermitAll(context, request)) {
      return true;
    }
    if (!loginUser) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    return true;
  }

  private isPermitAll(context: ExecutionContext, request: Request): boolean {
    const permitAll = this.reflector.getAllAndOverride<boolean>(PERMIT_ALL_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (permitAll) {
      return true;
    }
    const permitAllUrls = this.config.permitAllUrls;
    return permitAllUrls.length > 0 && matchAnyAntPattern(permitAllUrls, request.originalUrl);
  }
}
