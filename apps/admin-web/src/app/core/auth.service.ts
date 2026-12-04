import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { buildRoutes } from '../app.routes';
import { environment } from '../../environments/environment';
import {
  ApiResult,
  MenuNode,
  PermissionInfo,
  TokenInfo,
  UserInfo,
} from './models';
import { TokenStore } from './token.store';
import { VIEW_REGISTRY } from './view-registry';

const API = environment.apiBase;

/** 精简版只保留这些根菜单，其余后端菜单不注册路由、不展示。 */
const SUPPORTED_MENU_ROOTS = ['/system', '/infra', '/dashboard'];

/**
 * 后端菜单的 path 可能是相对父级的（如 system -> user），
 * 这里统一转成以 / 开头的完整路径，供菜单展示、路由注册和权限判断使用。
 */
function normalizeMenus(menus: MenuNode[], parentPath = ''): MenuNode[] {
  return menus.map((menu) => {
    const segment = menu.path ?? '';
    const fullPath = segment.startsWith('/')
      ? segment
      : `${parentPath}/${segment}`.replace(/\/+/g, '/');
    const path = fullPath || '/';

    return {
      ...menu,
      path,
      children: menu.children ? normalizeMenus(menu.children, path) : [],
    };
  });
}

function filterSupportedMenus(menus: MenuNode[]): MenuNode[] {
  return menus
    .filter((menu) =>
      SUPPORTED_MENU_ROOTS.some(
        (root) => menu.path === root || menu.path.startsWith(`${root}/`),
      ),
    )
    .map((menu) => ({
      ...menu,
      children: menu.children ? filterSupportedMenus(menu.children) : [],
    }));
}

/**
 * PoC 阶段只注册了少量页面，过滤掉没有实现页面的菜单，避免点击后 404。
 * 正式迁移时可去掉这一层，或改为只过滤“未实现模块”。
 */
function filterRegisteredMenus(menus: MenuNode[]): MenuNode[] {
  return menus
    .map((menu) => ({
      ...menu,
      children: menu.children ? filterRegisteredMenus(menu.children) : [],
    }))
    .filter(
      (menu) =>
        (menu.children?.length ?? 0) > 0 ||
        (menu.component != null && VIEW_REGISTRY[menu.component] != null),
    );
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenStore = inject(TokenStore);

  readonly user = signal<UserInfo | null>(null);
  readonly menus = signal<MenuNode[]>([]);
  readonly roles = signal<string[]>([]);
  readonly permissions = signal<string[]>([]);
  readonly routesReady = signal(false);
  readonly accessToken = this.tokenStore.accessToken;
  readonly isLoggedIn = computed(() => !!this.accessToken());

  /** 登录：解析租户 -> 拿令牌 -> 拉权限/菜单 -> 重建路由。 */
  async login(username: string, password: string): Promise<void> {
    await this.resolveTenantId();

    const result = await firstValueFrom(
      this.http.post<ApiResult<TokenInfo>>(`${API}/system/auth/login`, {
        username,
        password,
        tenantName: environment.tenantName,
      }),
    );
    if (result.code !== 0) throw new Error(result.msg ?? '登录失败');

    this.tokenStore.save(result.data.accessToken, result.data.refreshToken);
    try {
      await this.loadPermissionInfo();
    } catch (error) {
      this.clearSession();
      throw new Error(
        error instanceof Error ? `获取权限信息失败：${error.message}` : '获取权限信息失败',
      );
    }
    this.applyRoutes();
  }

  /** 应用启动时恢复会话：有令牌就拉取权限并注册动态路由。 */
  async restore(): Promise<void> {
    if (!this.tokenStore.accessToken()) return;
    try {
      await this.loadPermissionInfo();
      this.applyRoutes();
    } catch {
      this.clearSession();
    }
  }

  /** 退出登录，并恢复为空路由表。 */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${API}/system/auth/logout`, {}));
    } catch {
      // 登出接口失败也要清理本地状态
    } finally {
      this.clearSession();
      await this.router.navigateByUrl('/login');
    }
  }

  hasPermission(permission: string): boolean {
    const list = this.permissions();
    return list.includes('*:*:*') || list.includes(permission);
  }

  /**
   * 沿用原前端逻辑：先用租户名换租户编号，写入 tenant-id 请求头。
   * 租户关闭或接口不可用时忽略，不阻塞登录。
   */
  private async resolveTenantId(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<number>>(`${API}/system/tenant/get-id-by-name`, {
          params: { name: environment.tenantName },
        }),
      );
      if (result.code === 0 && result.data != null) {
        this.tokenStore.saveTenantId(String(result.data));
      }
    } catch {
      // 租户开关关闭时可忽略
    }
  }

  private async loadPermissionInfo(): Promise<void> {
    const result = await firstValueFrom(
      this.http.get<ApiResult<PermissionInfo>>(`${API}/system/auth/get-permission-info`),
    );
    if (result.code !== 0) throw new Error(result.msg ?? '获取权限信息失败');

    this.user.set(result.data.user);
    this.roles.set(result.data.roles ?? []);
    this.permissions.set(result.data.permissions ?? []);
    const normalized = normalizeMenus(result.data.menus ?? []);
    this.menus.set(filterRegisteredMenus(filterSupportedMenus(normalized)));
  }

  /** 按最新菜单重置路由配置；登录成功、刷新会话时都会执行。 */
  private applyRoutes(): void {
    this.router.resetConfig(buildRoutes(this.menus()));
    this.routesReady.set(true);
  }

  private clearSession(): void {
    this.tokenStore.clear();
    this.user.set(null);
    this.roles.set([]);
    this.permissions.set([]);
    this.menus.set([]);
    this.routesReady.set(false);
    this.router.resetConfig(buildRoutes([]));
  }
}
