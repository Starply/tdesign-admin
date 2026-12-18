/** 与后端 CommonResult 对应的统一响应结构。 */
export interface ApiResult<T> {
  code: number;
  data: T;
  msg?: string;
}

/** 分页结果的精简版，仅保留 PoC 用到的字段。 */
export interface PageResult<T> {
  list: T[];
  total: number;
}

/** 登录返回的令牌信息（对齐芋道 AuthLoginRespVO）。 */
export interface TokenInfo {
  accessToken: string;
  refreshToken: string;
  expiresTime: number;
}

/** 登录用户信息。 */
export interface UserInfo {
  id: number;
  nickname: string;
  avatar: string;
  deptId: number;
}

/** 后端菜单节点（对齐芋道 AuthPermissionInfoRespVO.menus）。 */
export interface MenuNode {
  id: number;
  name: string;
  path: string;
  icon?: string;
  component?: string;
  visible: boolean;
  children?: MenuNode[];
}

/** 权限信息（对齐芋道 get-permission-info）。 */
export interface PermissionInfo {
  user: UserInfo;
  roles: string[];
  permissions: string[];
  menus: MenuNode[];
}

/** 用户列表行（对齐芋道 UserRespVO）。 */
export interface UserRow {
  id: number;
  username: string;
  nickname: string;
  remark?: string;
  deptId?: number;
  deptName?: string;
  postIds?: number[];
  email?: string;
  mobile?: string;
  sex?: number;
  avatar?: string;
  status: number;
  loginIp?: string;
  loginDate?: number;
  createTime: number;
}

/** 角色列表行（对齐芋道 RoleRespVO）。 */
export interface RoleRow {
  id: number;
  name: string;
  code: string;
  sort: number;
  status: number;
  type?: number;
  remark?: string;
  dataScope?: number;
  createTime: number;
}

/** 租户列表行（对齐芋道 TenantRespVO）。 */
export interface TenantRow {
  id: number;
  name: string;
  contactName: string;
  contactMobile?: string;
  status: number;
  websites?: string[];
  packageId: number;
  expireTime: number;
  accountCount: number;
  createTime: number;
}

/** 租户套餐列表行（对齐芋道 TenantPackageRespVO）。 */
export interface TenantPackageRow {
  id: number;
  name: string;
  status: number;
  remark?: string;
  menuIds: number[];
  createTime?: number;
}

/** 菜单列表行（对齐芋道 MenuRespVO，树形返回）。 */
export interface MenuRow {
  id: number;
  name: string;
  permission?: string;
  type: number;
  sort: number;
  parentId: number;
  path?: string;
  icon?: string;
  component?: string;
  componentName?: string;
  status: number;
  visible: boolean;
  keepAlive?: boolean;
  alwaysShow?: boolean;
  createTime?: number;
  children?: MenuRow[];
}

/** 部门列表行（对齐芋道 DeptRespVO，树形返回）。 */
export interface DeptRow {
  id: number;
  name: string;
  parentId: number;
  sort: number;
  leaderUserId?: number;
  phone?: string;
  email?: string;
  status: number;
  createTime?: number;
  children?: DeptRow[];
}

/** 岗位列表行（对齐芋道 PostRespVO）。 */
export interface PostRow {
  id: number;
  name: string;
  code: string;
  sort: number;
  status: number;
  remark?: string;
  createTime?: number;
}

/** 字典类型列表行（对齐芋道 DictTypeRespVO）。 */
export interface DictTypeRow {
  id: number;
  name: string;
  type: string;
  status: number;
  remark?: string;
  createTime?: number;
}

/** 字典数据列表行（对齐芋道 DictDataRespVO）。 */
export interface DictDataRow {
  id: number;
  sort: number;
  label: string;
  value: string;
  dictType: string;
  status: number;
  colorType?: string;
  cssClass?: string;
  remark?: string;
  createTime?: number;
}

/** 通知公告列表行（对齐芋道 NoticeRespVO）。 */
export interface NoticeRow {
  id: number;
  title: string;
  type: number;
  content: string;
  status: number;
  remark?: string;
  createTime?: number;
}

/** 操作日志列表行（对齐芋道 OperateLogRespVO）。 */
export interface OperateLogRow {
  id: number;
  traceId?: string;
  userId?: number;
  userName?: string;
  userType?: number;
  type?: string;
  subType?: string;
  bizId?: number;
  action?: string;
  extra?: string;
  requestMethod?: string;
  requestUrl?: string;
  userIp?: string;
  userAgent?: string;
  createTime?: number;
}

/** 登录日志列表行（对齐芋道 LoginLogRespVO）。 */
export interface LoginLogRow {
  id: number;
  logType?: number;
  traceId?: string;
  userId?: number;
  userType?: number;
  username?: string;
  result?: number;
  userIp?: string;
  userAgent?: string;
  createTime?: number;
}

/** 下拉选项。 */
export interface OptionRow {
  label: string;
  value: number | string;
}
