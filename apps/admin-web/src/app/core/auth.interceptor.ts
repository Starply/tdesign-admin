import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { TokenStore } from './token.store';

/**
 * 统一追加 Authorization、tenant-id，等价于原前端 axios 请求拦截器。
 * 登录前先通过 get-id-by-name 写入 tenant-id，因此登录请求也能带上租户。
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStore = inject(TokenStore);
  const token = tokenStore.accessToken();
  const tenantId = tokenStore.tenantId();

  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (tenantId) headers['tenant-id'] = tenantId;

  if (!Object.keys(headers).length) return next(req);

  return next(req.clone({ setHeaders: headers }));
};
