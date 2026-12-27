import {
  HttpBackend,
  HttpContextToken,
  HttpErrorResponse,
  HttpEvent,
  HttpHeaders,
  HttpInterceptorFn,
  HttpParams,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  catchError,
  filter,
  firstValueFrom,
  from,
  map,
  of,
  switchMap,
  throwError,
} from 'rxjs';

import { environment } from '../../environments/environment';
import { ApiResult, TokenInfo } from './models';
import { TokenStore } from './token.store';

const API = environment.apiBase;

/** 标记请求已经过刷新令牌重试，避免死循环。 */
const AUTH_RETRY = new HttpContextToken<boolean>(() => false);

/** 登录/刷新等匿名认证接口不做刷新令牌重试，避免递归调用。 */
const NO_REFRESH_PATHS = [
  '/system/auth/login',
  '/system/auth/register',
  '/system/auth/sms-login',
  '/system/auth/send-sms-code',
  '/system/auth/reset-password',
  '/system/auth/social-login',
  '/system/auth/social-auth-redirect',
  '/system/auth/create-qrcode',
  '/system/auth/qrcode-login',
  '/system/auth/refresh-token',
  '/system/auth/logout',
];

let refreshInFlight: Promise<string | null> | null = null;
let redirecting = false;

class ApiUnauthorizedError extends Error {}

function isApiUnauthorized(body: unknown): boolean {
  return (
    !!body &&
    typeof body === 'object' &&
    (body as { code?: number }).code === 401
  );
}

function isUnauthorized(error: unknown): boolean {
  if (error instanceof HttpErrorResponse && error.status === 401) return true;
  if (error instanceof ApiUnauthorizedError) return true;
  const body = (error as { error?: { code?: number } } | null)?.error;
  return body?.code === 401;
}

function isRefreshExcluded(url: string): boolean {
  return NO_REFRESH_PATHS.some((path) => url.includes(path));
}

function attachAuth(req: HttpRequest<unknown>, tokenStore: TokenStore): HttpRequest<unknown> {
  const headers: Record<string, string> = {};
  const token = tokenStore.accessToken();
  const tenantId = tokenStore.tenantId();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (tenantId) headers['tenant-id'] = tenantId;
  if (!Object.keys(headers).length) return req;
  return req.clone({ setHeaders: headers });
}

/**
 * 用 HttpBackend 直接调用刷新接口，避开拦截器链，防止刷新请求自身触发刷新；
 * 并发 401 共享同一个刷新 Promise，刷新成功后用新令牌重放原请求。
 */
function refreshAccessToken(
  backend: HttpBackend,
  tokenStore: TokenStore,
): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = tokenStore.refreshToken();
  if (!refreshToken) return Promise.resolve(null);

  const headers: Record<string, string> = {};
  const tenantId = tokenStore.tenantId();
  if (tenantId) headers['tenant-id'] = tenantId;

  const refreshReq = new HttpRequest<Record<string, never>>(
    'POST',
    `${API}/system/auth/refresh-token`,
    {},
    {
      headers: new HttpHeaders(headers),
      params: new HttpParams().set('refreshToken', refreshToken),
    },
  );

  const request = firstValueFrom(
    backend.handle(refreshReq).pipe(
      filter(
        (event): event is HttpResponse<ApiResult<TokenInfo>> =>
          event instanceof HttpResponse,
      ),
      map((response) => {
        const body = response.body;
        if (!body || body.code !== 0 || !body.data?.accessToken) return null;
        tokenStore.save(body.data.accessToken, body.data.refreshToken);
        return body.data.accessToken;
      }),
      catchError(() => of(null)),
    ),
  );
  refreshInFlight = request.finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/** 刷新失败或没有刷新令牌时清理会话并回到登录页（全量跳转以重置动态路由与内存状态）。 */
function handleAuthFailure(tokenStore: TokenStore, router: Router): void {
  tokenStore.clear();
  if (redirecting) return;
  const url = router.url;
  if (!url || url === '/' || url.startsWith('/login') || url.startsWith('/social-login')) {
    return;
  }
  redirecting = true;
  window.location.assign(`/login?redirect=${encodeURIComponent(url)}`);
}

function ensureApiAuthorized<T extends HttpEvent<unknown>>(event: T): T {
  if (event instanceof HttpResponse && isApiUnauthorized(event.body)) {
    throw new ApiUnauthorizedError();
  }
  return event;
}

/**
 * 统一追加 Authorization、tenant-id，等价于原前端 axios 请求拦截器；
 * 同时处理令牌过期（HTTP 401 或响应体 code=401）的无感刷新与请求重放。
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenStore = inject(TokenStore);
  const router = inject(Router);
  const backend = inject(HttpBackend);
  const hadAuth = !!tokenStore.accessToken();
  const authedReq = attachAuth(req, tokenStore);

  return next(authedReq).pipe(
    map((event) => ensureApiAuthorized(event)),
    catchError((error: unknown) => {
      if (!isUnauthorized(error) || !hadAuth) {
        return throwError(() => error);
      }
      if (
        req.context.get(AUTH_RETRY) ||
        isRefreshExcluded(req.url) ||
        !tokenStore.refreshToken()
      ) {
        if (!req.context.get(AUTH_RETRY) && !isRefreshExcluded(req.url)) {
          handleAuthFailure(tokenStore, router);
        }
        return throwError(() => error);
      }

      return from(refreshAccessToken(backend, tokenStore)).pipe(
        switchMap((newToken) => {
          if (!newToken) {
            handleAuthFailure(tokenStore, router);
            return throwError(() => error);
          }
          const retryReq = attachAuth(
            req.clone({ context: req.context.set(AUTH_RETRY, true) }),
            tokenStore,
          );
          return next(retryReq).pipe(
            map((event) => ensureApiAuthorized(event)),
            catchError((retryError: unknown) => {
              if (isUnauthorized(retryError)) {
                handleAuthFailure(tokenStore, router);
              }
              return throwError(() => retryError);
            }),
          );
        }),
      );
    }),
  );
};
