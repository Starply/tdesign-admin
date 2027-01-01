import type { DeptDataPermission } from '../../common/context/data-permission';
import { RequestContext } from '../../common/context/request-context';

/** 需要按部门数据权限过滤的模型：模型名 -> 过滤字段 */
const DEPT_SCOPE_MODELS = new Set(['system_users']);
/** 部门表本身按主键过滤 */
const DEPT_ID_SCOPE_MODELS = new Set(['system_dept']);

/**
 * 强制不返回任何数据的数据权限条件。
 * Prisma 对 `in: []` 会生成 `IN (NULL)` 恒假条件，等价于芋道数据权限插件的 `1 = 2`。
 */
const EMPTY_CONDITION: Record<string, unknown> = { id: { in: [] as bigint[] } };

/** 判断数据权限是否对读操作产生实际限制 */
function isRestricted(permission: DeptDataPermission): boolean {
  return !permission.all;
}

/**
 * 构建单个模型的数据权限条件，对应芋道 DeptDataPermissionRule：
 * - 部门/用户表按可访问部门拼接 `dept_id in (...)`，或（仅本人）拼接 `id = 登录用户`；
 * - 部门表按主键拼接 `id in (...)`；
 * - 其余表不限制。
 * 返回 null 表示不需要追加条件。
 */
export function buildDataPermissionWhere(
  modelName: string,
  permission: DeptDataPermission | undefined,
  loginUserId: bigint | undefined,
): Record<string, unknown> | null {
  if (!permission || !isRestricted(permission)) {
    return null;
  }
  const deptIds = permission.deptIds;
  if (DEPT_ID_SCOPE_MODELS.has(modelName)) {
    return { id: { in: deptIds } };
  }
  if (!DEPT_SCOPE_MODELS.has(modelName)) {
    return null;
  }
  const conditions: Record<string, unknown>[] = [];
  if (deptIds.length > 0) {
    conditions.push({ dept_id: { in: deptIds } });
  }
  if (permission.self && loginUserId !== undefined) {
    conditions.push({ id: loginUserId });
  }
  if (conditions.length === 0) {
    return EMPTY_CONDITION;
  }
  return conditions.length === 1 ? conditions[0] : { OR: conditions };
}

/** 读取当前请求上下文中的数据权限：未登录或已关闭数据权限时返回 undefined */
export function getCurrentDeptDataPermission(): DeptDataPermission | undefined {
  const context = RequestContext.get();
  if (!context || context.ignoreTenant || context.ignoreDataPermission) {
    return undefined;
  }
  return context.dataPermission;
}

/** 判断部门是否在当前登录用户的数据权限范围内；未登录或数据权限为全部时放行 */
export function isDeptInDataPermission(deptId: bigint): boolean {
  const permission = getCurrentDeptDataPermission();
  if (!permission || permission.all) {
    return true;
  }
  return permission.deptIds.some((id) => id === deptId);
}
