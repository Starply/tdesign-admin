import { Injectable, signal } from '@angular/core';

const ACCESS_TOKEN_KEY = 'tdesign-admin-access-token';
const REFRESH_TOKEN_KEY = 'tdesign-admin-refresh-token';
const TENANT_ID_KEY = 'tdesign-admin-tenant-id';

/**
 * 只负责令牌与租户标识的持久化。
 * 单独拆出来是为了让路由守卫、HTTP 拦截器不依赖 AuthService，避免模块循环引用。
 */
@Injectable({ providedIn: 'root' })
export class TokenStore {
  readonly accessToken = signal<string | null>(localStorage.getItem(ACCESS_TOKEN_KEY));
  readonly refreshToken = signal<string | null>(localStorage.getItem(REFRESH_TOKEN_KEY));
  readonly tenantId = signal<string | null>(localStorage.getItem(TENANT_ID_KEY));

  save(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    this.accessToken.set(accessToken);
    this.refreshToken.set(refreshToken);
  }

  saveTenantId(tenantId: string): void {
    localStorage.setItem(TENANT_ID_KEY, tenantId);
    this.tenantId.set(tenantId);
  }

  clear(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    this.accessToken.set(null);
    this.refreshToken.set(null);
  }
}
