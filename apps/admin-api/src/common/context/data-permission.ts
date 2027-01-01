/**
 * 部门数据权限，对应芋道 `DeptDataPermissionRespDTO`。
 * 由当前登录用户拥有角色的 `data_scope` 汇总而来，在 Prisma 代理层拼接查询条件。
 */
export interface DeptDataPermission {
  /** 是否拥有全部数据权限（任一角色为全部数据范围即为 true） */
  all: boolean;
  /** 可访问的部门编号集合 */
  deptIds: bigint[];
  /** 是否拥有「仅本人」的数据权限 */
  self: boolean;
}

/** 无任何数据权限：既不能看全部，也没有可访问的部门与本人数据 */
export const EMPTY_DEPT_DATA_PERMISSION: DeptDataPermission = {
  all: false,
  deptIds: [],
  self: false,
};
