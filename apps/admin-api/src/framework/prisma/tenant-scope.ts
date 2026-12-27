import { Prisma, PrismaClient } from '@prisma/client';

import { RequestContext } from '../../common/context/request-context';

interface ModelMeta {
  hasTenantId: boolean;
  hasDeleted: boolean;
}

/** 从 Prisma DMMF 中读取每个模型是否包含 tenant_id / deleted 字段 */
const MODEL_META = new Map<string, ModelMeta>();
for (const model of Prisma.dmmf.datamodel.models) {
  const fields = new Set(model.fields.map((field) => field.name));
  MODEL_META.set(model.name, {
    hasTenantId: fields.has('tenant_id'),
    hasDeleted: fields.has('deleted'),
  });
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

/** 根据当前请求上下文改写 Prisma 查询参数 */
function scopeArgs(
  meta: ModelMeta,
  operation: string,
  args: unknown[],
  tenantEnabled: boolean,
): unknown[] {
  // 在调用时同步读取上下文；Prisma 扩展回调内 AsyncLocalStorage 会丢失，因此放在代理层处理
  const context = RequestContext.get();
  const effectiveTenantId = tenantEnabled && !context?.ignoreTenant ? context?.tenantId : undefined;
  const applySoftDelete = meta.hasDeleted && !context?.includeDeleted;
  const applyTenant = meta.hasTenantId && effectiveTenantId !== undefined;
  if (!applySoftDelete && !applyTenant) {
    return args;
  }

  const filters: Record<string, unknown>[] = [];
  if (applySoftDelete) {
    filters.push({ deleted: false });
  }
  if (applyTenant) {
    filters.push({ tenant_id: effectiveTenantId });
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
        const scopedArgs = scopeArgs(meta, String(property), args, tenantEnabled);
        return value.apply(target, scopedArgs);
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
