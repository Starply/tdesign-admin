import { AsyncLocalStorage } from 'node:async_hooks';

import type { DeptDataPermission } from './data-permission';

/** 当前登录用户，对应芋道 LoginUser */
export interface LoginUser {
  /** 用户编号 */
  id: bigint;
  /** 用户类型，见 UserTypeEnum */
  userType: number;
  /** 租户编号 */
  tenantId?: bigint;
  /** 额外信息，例如 nickname、deptId */
  info?: Record<string, string>;
  /** 授权范围 */
  scopes?: string[];
  /** 过期时间 */
  expiresTime?: Date;
}

/** 单次请求（或任务）的上下文，替代 Java 端的 ThreadLocal */
export interface RequestContextStore {
  /** 链路追踪编号 */
  traceId: string;
  /** 当前租户编号 */
  tenantId?: bigint;
  /** 访问的租户编号（跨租户访问） */
  visitTenantId?: bigint;
  /** 是否忽略租户过滤 */
  ignoreTenant: boolean;
  /** 是否忽略数据权限过滤 */
  ignoreDataPermission: boolean;
  /** 是否包含已逻辑删除的数据 */
  includeDeleted: boolean;
  /** 当前登录用户 */
  loginUser?: LoginUser;
  /** 当前登录用户的部门数据权限，由 DataPermissionGuard 在认证之后解析 */
  dataPermission?: DeptDataPermission;
  /** 请求开始时间戳（毫秒） */
  startTime: number;
  method: string;
  url: string;
  ip: string;
  userAgent: string;
}

const storage = new AsyncLocalStorage<RequestContextStore>();

/** 创建上下文存储，供请求中间件与定时任务等非请求场景复用 */
export function createRequestContextStore(
  overrides: Partial<RequestContextStore> = {},
): RequestContextStore {
  return {
    traceId: '',
    ignoreTenant: false,
    ignoreDataPermission: false,
    includeDeleted: false,
    startTime: Date.now(),
    method: '',
    url: '',
    ip: '',
    userAgent: '',
    ...overrides,
  };
}

/**
 * 请求上下文工具，替代芋道的 TenantContextHolder / SecurityFrameworkUtils。
 * 基于 AsyncLocalStorage 实现异步调用链透传。
 */
export class RequestContext {
  static run<T>(store: RequestContextStore, callback: () => T): T {
    return storage.run(store, callback);
  }

  static get(): RequestContextStore | undefined {
    return storage.getStore();
  }

  static getOrThrow(): RequestContextStore {
    const store = storage.getStore();
    if (!store) {
      throw new Error('RequestContext 不存在，请确认请求经过 requestContextMiddleware');
    }
    return store;
  }

  static getTenantId(): bigint | undefined {
    return storage.getStore()?.tenantId;
  }

  static getLoginUser(): LoginUser | undefined {
    return storage.getStore()?.loginUser;
  }

  static getLoginUserId(): bigint | undefined {
    return storage.getStore()?.loginUser?.id;
  }

  static setLoginUser(loginUser: LoginUser): void {
    const store = storage.getStore();
    if (store) {
      store.loginUser = loginUser;
    }
  }

  static setTenantId(tenantId: bigint | undefined): void {
    const store = storage.getStore();
    if (store) {
      store.tenantId = tenantId;
    }
  }

  static getDataPermission(): DeptDataPermission | undefined {
    return storage.getStore()?.dataPermission;
  }

  static setDataPermission(dataPermission: DeptDataPermission | undefined): void {
    const store = storage.getStore();
    if (store) {
      store.dataPermission = dataPermission;
    }
  }

  /** 在忽略租户过滤的上下文中执行，等价于芋道 @TenantIgnore */
  static runWithoutTenant<T>(callback: () => T): T {
    // 忽略租户的场景（后台任务、登录等）同时绕过数据权限，避免被当前登录用户的数据范围误过滤
    return RequestContext.runWith({ ignoreTenant: true, ignoreDataPermission: true }, callback);
  }

  /** 在忽略数据权限的上下文中执行，对应芋道 @DataPermission(enable = false) */
  static runWithoutDataPermission<T>(callback: () => T): T {
    return RequestContext.runWith({ ignoreDataPermission: true }, callback);
  }

  /** 在包含已逻辑删除数据的上下文中执行 */
  static runWithDeleted<T>(callback: () => T): T {
    return RequestContext.runWith({ includeDeleted: true }, callback);
  }

  /** 以指定租户上下文执行，适合登录、定时任务等非请求场景 */
  static runWithTenant<T>(tenantId: bigint, callback: () => T): T {
    return RequestContext.runWith({ tenantId }, callback);
  }

  private static runWith<T>(overrides: Partial<RequestContextStore>, callback: () => T): T {
    const current = storage.getStore();
    const base = current ? { ...current } : createRequestContextStore();
    return storage.run({ ...base, ...overrides }, callback);
  }
}
