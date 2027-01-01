import { Prisma, PrismaClient } from '@prisma/client';

import { RequestContext } from '../../common/context/request-context';
import { buildDataPermissionWhere, getCurrentDeptDataPermission } from './data-permission';

interface ModelMeta {
  hasTenantId: boolean;
  hasDeleted: boolean;
  hasCreateTime: boolean;
  hasUpdateTime: boolean;
}

/** 从 Prisma DMMF 中读取每个模型是否包含 tenant_id / deleted / 审计时间字段 */
const MODEL_META = new Map<string, ModelMeta>();
for (const model of Prisma.dmmf.datamodel.models) {
  const fields = new Set(model.fields.map((field) => field.name));
  MODEL_META.set(model.name, {
    hasTenantId: fields.has('tenant_id'),
    hasDeleted: fields.has('deleted'),
    hasCreateTime: fields.has('create_time'),
    hasUpdateTime: fields.has('update_time'),
  });
}

/**
 * 对齐芋道 MyBatis-Plus MetaObjectHandler：写入时自动填充 create_time / update_time。
 * Prisma 对 @default(now()) 使用 UTC 生成值，不会经过代理层的 +8 小时平移，需显式补上 Date。
 */
function withAuditTimes(meta: ModelMeta, operation: string, args: unknown[]): unknown[] {
  if (!meta.hasCreateTime && !meta.hasUpdateTime) {
    return args;
  }
  const now = new Date();
  const fillCreate = (data: Record<string, unknown>): Record<string, unknown> => {
    const result = { ...data };
    if (meta.hasCreateTime && result.create_time === undefined) {
      result.create_time = now;
    }
    if (meta.hasUpdateTime && result.update_time === undefined) {
      result.update_time = now;
    }
    return result;
  };
  const fillUpdate = (data: unknown): unknown => {
    if (!meta.hasUpdateTime || data === null || typeof data !== 'object' || Array.isArray(data)) {
      return data;
    }
    const record = data as Record<string, unknown>;
    return record.update_time === undefined ? { ...record, update_time: now } : data;
  };

  switch (operation) {
    case 'create':
    case 'createMany': {
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      const data = input.data;
      if (Array.isArray(data)) {
        input.data = data.map((item) =>
          fillCreate((item as Record<string, unknown>) ?? {}),
        );
      } else if (data !== null && typeof data === 'object') {
        input.data = fillCreate(data as Record<string, unknown>);
      }
      return [input, ...args.slice(1)];
    }
    case 'update':
    case 'updateMany': {
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      input.data = fillUpdate(input.data);
      return [input, ...args.slice(1)];
    }
    case 'upsert': {
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      if (input.create !== null && typeof input.create === 'object') {
        input.create = fillCreate(input.create as Record<string, unknown>);
      }
      input.update = fillUpdate(input.update);
      return [input, ...args.slice(1)];
    }
    default:
      return args;
  }
}

function isEmptyObject(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  );
}

function combineWhere(existing: unknown, filters: Record<string, unknown>[]): unknown {
  if (filters.length === 0) {
    return existing;
  }
  const hasExisting = existing !== undefined && existing !== null && !isEmptyObject(existing);
  if (!hasExisting) {
    return filters.length === 1 ? filters[0] : { AND: filters };
  }
  return { AND: [existing, ...filters] };
}

function withTenantId(data: Record<string, unknown>, tenantId: bigint): Record<string, unknown> {
  return data.tenant_id === undefined ? { ...data, tenant_id: tenantId } : data;
}

/** 唯一条件查询（findUnique / update / delete / upsert）必须保留顶层唯一字段，不能整体包进 AND */
function mergeWhereKeepUnique(existing: unknown, filters: Record<string, unknown>[]): unknown {
  const merged: Record<string, unknown> = {
    ...((existing as Record<string, unknown> | undefined) ?? {}),
  };
  for (const filter of filters) {
    Object.assign(merged, filter);
  }
  return merged;
}

/**
 * MySQL DATETIME 为不带时区的本地时间，芋道 Java 使用系统时区（Asia/Shanghai，+08:00）的
 * LocalDateTime 读写，而 Prisma 按 UTC 解析 DATETIME，因此需要在代理层对写入的 Date
 * 加 8 小时、对读取到的 Date 减 8 小时，保证与 Java 端读写同一份数据时的语义一致。
 */
const MYSQL_DATETIME_OFFSET_MS = 8 * 60 * 60 * 1000;

/** 递归平移对象/数组中的 Date 值，保留 Decimal、Buffer 等类实例原样 */
function shiftDates(value: unknown, offsetMs: number): unknown {
  if (value instanceof Date) {
    return new Date(value.getTime() + offsetMs);
  }
  if (Array.isArray(value)) {
    return value.map((item) => shiftDates(item, offsetMs));
  }
  if (value !== null && typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      const result: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) {
        result[key] = shiftDates(item, offsetMs);
      }
      return result;
    }
  }
  return value;
}

/** 需要拼接数据权限条件的操作：仅列表、统计与批量写操作，唯一条件查询保持原有语义 */
const DATA_PERMISSION_OPERATIONS = new Set([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'deleteMany',
]);

/** 根据当前请求上下文改写 Prisma 查询参数 */
function scopeArgs(
  meta: ModelMeta,
  modelName: string,
  operation: string,
  args: unknown[],
  tenantEnabled: boolean,
): unknown[] {
  // 在调用时同步读取上下文；Prisma 扩展回调内 AsyncLocalStorage 会丢失，因此放在代理层处理
  const context = RequestContext.get();
  const effectiveTenantId = tenantEnabled && !context?.ignoreTenant ? context?.tenantId : undefined;
  const applySoftDelete = meta.hasDeleted && !context?.includeDeleted;
  const applyTenant = meta.hasTenantId && effectiveTenantId !== undefined;
  // 拼装顺序与芋道一致：租户 -> 数据权限 -> 业务条件
  const dataPermissionWhere = DATA_PERMISSION_OPERATIONS.has(operation)
    ? buildDataPermissionWhere(
        modelName,
        getCurrentDeptDataPermission(),
        context?.loginUser?.id,
      )
    : null;
  if (!applySoftDelete && !applyTenant && !dataPermissionWhere) {
    return args;
  }

  const filters: Record<string, unknown>[] = [];
  if (applySoftDelete) {
    filters.push({ deleted: false });
  }
  if (applyTenant) {
    filters.push({ tenant_id: effectiveTenantId });
  }
  if (dataPermissionWhere) {
    filters.push(dataPermissionWhere);
  }

  switch (operation) {
    case 'findUnique':
    case 'findUniqueOrThrow':
    case 'update':
    case 'delete': {
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      input.where = mergeWhereKeepUnique(input.where, filters);
      return [input, ...args.slice(1)];
    }
    case 'findMany':
    case 'findFirst':
    case 'findFirstOrThrow':
    case 'count':
    case 'aggregate':
    case 'groupBy':
    case 'updateMany':
    case 'deleteMany': {
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      input.where = combineWhere(input.where, filters);
      return [input, ...args.slice(1)];
    }
    case 'create': {
      if (!applyTenant) {
        return args;
      }
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      input.data = withTenantId((input.data as Record<string, unknown>) ?? {}, effectiveTenantId);
      return [input, ...args.slice(1)];
    }
    case 'createMany': {
      if (!applyTenant) {
        return args;
      }
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      const data = input.data;
      input.data = Array.isArray(data)
        ? data.map((item) => withTenantId(item as Record<string, unknown>, effectiveTenantId))
        : withTenantId((data as Record<string, unknown>) ?? {}, effectiveTenantId);
      return [input, ...args.slice(1)];
    }
    case 'upsert': {
      if (!applyTenant) {
        return args;
      }
      const input = { ...((args[0] as Record<string, unknown>) ?? {}) };
      input.create = withTenantId((input.create as Record<string, unknown>) ?? {}, effectiveTenantId);
      input.where = mergeWhereKeepUnique(input.where, [{ tenant_id: effectiveTenantId }]);
      return [input, ...args.slice(1)];
    }
    default:
      return args;
  }
}

/** 包装单个模型委托，使其所有方法自动带上租户与逻辑删除条件 */
function wrapModelDelegate<T extends object>(modelName: string, delegate: T, tenantEnabled: boolean): T {
  const meta = MODEL_META.get(modelName);
  if (!meta) {
    return delegate;
  }
  return new Proxy(delegate, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof value !== 'function') {
        return value;
      }
      return (...args: unknown[]) => {
        const scopedArgs = scopeArgs(meta, modelName, String(property), args, tenantEnabled);
        const auditedArgs = withAuditTimes(meta, String(property), scopedArgs);
        // 写入前将 Date 平移为 Asia/Shanghai 本地时间，读取结果再平移回真实时间戳
        const writeArgs = shiftDates(auditedArgs, MYSQL_DATETIME_OFFSET_MS) as unknown[];
        const result = value.apply(target, writeArgs);
        if (result && typeof result.then === 'function') {
          return result.then((res: unknown) => shiftDates(res, -MYSQL_DATETIME_OFFSET_MS));
        }
        return result;
      };
    },
  });
}

/**
 * 为 Prisma Client / 交互式事务客户端套上多租户与逻辑删除作用域。
 * 对应芋道的 TenantLineInnerInterceptor + MyBatis-Plus 逻辑删除：
 * - 查询 / 更新 / 删除自动追加 `deleted = false` 与当前 `tenant_id` 条件；
 * - 新增自动补全 `tenant_id`；
 * - 通过 RequestContext.runWithoutTenant / runWithDeleted 或 @TenantIgnore 跳过；
 * - 原生 SQL（$queryRaw / $executeRaw）不会经过该包装。
 */
export function createTenantScopedClient<T extends object>(client: T, tenantEnabled: boolean): T {
  return new Proxy(client, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof property === 'string' && MODEL_META.has(property) && value && typeof value === 'object') {
        return wrapModelDelegate(property, value as object, tenantEnabled);
      }
      if (property === '$transaction' && typeof value === 'function') {
        return (...args: unknown[]) => {
          if (typeof args[0] === 'function') {
            const [callback, options] = args as [
              (tx: T) => Promise<unknown>,
              { maxWait?: number; timeout?: number; isolationLevel?: unknown } | undefined,
            ];
            return value
              .call(target, (tx: T) => callback(createTenantScopedClient(tx, tenantEnabled)), options)
              .then((result: unknown) => result);
          }
          return value.apply(target, args);
        };
      }
      return typeof value === 'function' ? value.bind(target) : value;
    },
  }) as T;
}

/** 创建带有租户与逻辑删除作用域的 Prisma 客户端 */
export function createPrismaClient(options: Prisma.PrismaClientOptions, tenantEnabled: boolean) {
  const base = new PrismaClient(options);
  return createTenantScopedClient(base, tenantEnabled);
}

export type ScopedPrismaClient = ReturnType<typeof createPrismaClient>;
