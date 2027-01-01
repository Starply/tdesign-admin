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

const API = environment.apiBase;

export interface LoginOptions {
  tenantName?: string;
  captchaVerification?: string;
  socialType?: number;
  socialCode?: string;
  socialState?: string;
}

export interface RegisterPayload {
  tenantName: string;
  username: string;
  nickname: string;
  password: string;
  confirmPassword?: string;
  captchaVerification?: string;
}

export interface ResetPasswordPayload {
  tenantName: string;
  mobile: string;
  code: string;
  password: string;
  check_password?: string;
  captchaVerification?: string;
}

export interface QrcodeTicket {
  qrcodeId: string;
  secret: string;
  qrContent: string;
  expiresIn: number;
}

export interface QrcodePollResult {
  status: number;
  login?: TokenInfo;
}

export interface OAuth2AuthorizeInfo {
  client: { name: string; logo: string };
  scopes: { key: string; value: boolean }[];
}

export interface OAuth2AuthorizeParams {
  responseType: string;
  clientId: string;
  redirectUri: string;
  state: string;
  autoApprove: boolean;
  checkedScopes: string[];
  uncheckedScopes: string[];
}

function ensureOk<T>(result: ApiResult<T>, fallback: string): T {
  if (result.code !== 0) throw new Error(result.msg || fallback);
  return result.data;
}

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
  async login(
    username: string,
    password: string,
    options: LoginOptions = {},
  ): Promise<void> {
    const tenantName = options.tenantName?.trim() || environment.tenantName;
    await this.setTenantByName(tenantName);

    const result = await firstValueFrom(
      this.http.post<ApiResult<TokenInfo>>(`${API}/system/auth/login`, {
        username,
        password,
        tenantName,
        captchaVerification: options.captchaVerification ?? '',
        socialType: options.socialType,
        socialCode: options.socialCode,
        socialState: options.socialState,
      }),
    );
    const token = ensureOk(result, '登录失败');
    await this.completeLogin(token);
  }

  /** 注册：解析租户 -> 注册并拿令牌 -> 拉权限/菜单 -> 重建路由。 */
  async register(payload: RegisterPayload): Promise<TokenInfo> {
    const tenantName = payload.tenantName.trim() || environment.tenantName;
    const tenantId = await this.setTenantByName(tenantName);
    const result = await firstValueFrom(
      this.http.post<ApiResult<TokenInfo>>(`${API}/system/auth/register`, {
        tenantName,
        tenantId,
        username: payload.username,
        nickname: payload.nickname,
        password: payload.password,
        confirmPassword: payload.confirmPassword,
        captchaVerification: payload.captchaVerification ?? '',
      }),
    );
    const token = ensureOk(result, '注册失败');
    await this.completeLogin(token);
    return token;
  }

  /** 发送短信验证码：scene 21 登录、23 重置密码（重置密码需要滑块验证码）。 */
  async sendSmsCode(
    mobile: string,
    scene: number,
    tenantName: string,
    captchaVerification?: string,
  ): Promise<void> {
    const name = tenantName.trim() || environment.tenantName;
    await this.setTenantByName(name);
    const result = await firstValueFrom(
      this.http.post<ApiResult<boolean>>(`${API}/system/auth/send-sms-code`, {
        mobile,
        scene,
        tenantName: name,
        captchaVerification: captchaVerification ?? '',
      }),
    );
    ensureOk(result, '发送验证码失败');
  }

  /** 短信验证码登录。 */
  async smsLogin(mobile: string, code: string, tenantName: string): Promise<TokenInfo> {
    const name = tenantName.trim() || environment.tenantName;
    await this.setTenantByName(name);
    const result = await firstValueFrom(
      this.http.post<ApiResult<TokenInfo>>(`${API}/system/auth/sms-login`, {
        mobile,
        code,
      }),
    );
    const token = ensureOk(result, '登录失败');
    await this.completeLogin(token);
    return token;
  }

  /** 短信重置密码。 */
  async resetPassword(payload: ResetPasswordPayload): Promise<void> {
    const tenantName = payload.tenantName.trim() || environment.tenantName;
    await this.setTenantByName(tenantName);
    const result = await firstValueFrom(
      this.http.post<ApiResult<boolean>>(`${API}/system/auth/reset-password`, {
        mobile: payload.mobile,
        code: payload.code,
        password: payload.password,
        tenantName,
        captchaVerification: payload.captchaVerification ?? '',
      }),
    );
    ensureOk(result, '重置密码失败');
  }

  /** 生成扫码登录二维码。 */
  async createQrcode(tenantName: string): Promise<QrcodeTicket> {
    const name = tenantName.trim() || environment.tenantName;
    await this.setTenantByName(name);
    const result = await firstValueFrom(
      this.http.post<ApiResult<QrcodeTicket>>(`${API}/system/auth/create-qrcode`, null),
    );
    return ensureOk(result, '生成二维码失败');
  }

  /** 轮询扫码登录状态：0 等待扫码、1 已确认。 */
  async pollQrcode(qrcodeId: string, secret: string): Promise<QrcodePollResult> {
    const result = await firstValueFrom(
      this.http.post<ApiResult<QrcodePollResult>>(`${API}/system/auth/qrcode-login`, {
        qrcodeId,
        secret,
      }),
    );
    return ensureOk(result, '查询扫码状态失败');
  }

  /** 获取社交登录授权跳转地址。 */
  async socialAuthRedirect(type: number, redirectUri: string): Promise<string> {
    const result = await firstValueFrom(
      this.http.get<ApiResult<string>>(
        `${API}/system/auth/social-auth-redirect?type=${type}&redirectUri=${encodeURIComponent(redirectUri)}`,
      ),
    );
    return ensureOk(result, '获取授权地址失败') ?? '';
  }

  /** 社交快捷登录（已绑定用户直接拿令牌）。 */
  async socialLogin(type: number, code: string, state: string): Promise<TokenInfo> {
    const result = await firstValueFrom(
      this.http.post<ApiResult<TokenInfo>>(`${API}/system/auth/social-login`, {
        type,
        code,
        state,
      }),
    );
    const token = ensureOk(result, '社交登录失败');
    await this.completeLogin(token);
    return token;
  }

  /** OAuth2 授权页信息（应用名、图标与授权范围）。 */
  async getOAuth2AuthorizeInfo(clientId: string): Promise<OAuth2AuthorizeInfo> {
    const result = await firstValueFrom(
      this.http.get<ApiResult<OAuth2AuthorizeInfo>>(`${API}/system/oauth2/authorize`, {
        params: { clientId },
      }),
    );
    return ensureOk(result, '获取授权信息失败');
  }

  /** OAuth2 同意/拒绝授权，返回重定向地址（自动授权不通过时为空）。 */
  async authorizeOAuth2(params: OAuth2AuthorizeParams): Promise<string | null> {
    const scopes: Record<string, boolean> = {};
    for (const scope of params.checkedScopes) scopes[scope] = true;
    for (const scope of params.uncheckedScopes) scopes[scope] = false;
    const result = await firstValueFrom(
      this.http.post<ApiResult<string | null>>(`${API}/system/oauth2/authorize`, null, {
        params: {
          response_type: params.responseType,
          client_id: params.clientId,
          redirect_uri: params.redirectUri,
          state: params.state,
          auto_approve: String(params.autoApprove),
          scope: JSON.stringify(scopes),
        },
      }),
    );
    return ensureOk(result, '授权失败');
  }

  /** 已有令牌（注册、短信、扫码、社交登录）后的统一收尾：保存令牌并加载权限路由。 */
  async completeLogin(token: TokenInfo): Promise<void> {
    this.tokenStore.save(token.accessToken, token.refreshToken);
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

  /** 个人中心修改昵称/头像后同步顶栏展示的用户信息。 */
  updateUser(patch: Partial<UserInfo>): void {
    this.user.update((user) => (user ? { ...user, ...patch } : user));
  }

  /**
   * 沿用原前端逻辑：先用租户名换租户编号，写入 tenant-id 请求头。
   * 租户不存在时直接抛出错误，避免后续请求缺租户头。
   */
  async setTenantByName(tenantName: string): Promise<number> {
    const name = tenantName.trim();
    if (!name) throw new Error('请输入租户名称');
    const result = await firstValueFrom(
      this.http.get<ApiResult<number>>(`${API}/system/tenant/get-id-by-name`, {
        params: { name },
      }),
    );
    const tenantId = ensureOk(result, '获取租户失败');
    if (tenantId == null) throw new Error('租户不存在，请检查租户名称');
    this.tokenStore.saveTenantId(String(tenantId));
    return tenantId;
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
    this.menus.set(normalized);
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
