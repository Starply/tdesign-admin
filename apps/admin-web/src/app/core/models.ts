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

/** 短信渠道列表行（对齐芋道 SmsChannelRespVO）。 */
export interface SmsChannelRow {
  id: number;
  signature: string;
  code: string;
  status: number;
  remark?: string;
  apiKey?: string;
  apiSecret?: string;
  callbackUrl?: string;
  createTime?: number;
}

/** 短信模板列表行（对齐芋道 SmsTemplateRespVO）。 */
export interface SmsTemplateRow {
  id: number;
  type: number;
  status: number;
  code: string;
  name: string;
  content: string;
  params?: string[];
  remark?: string;
  apiTemplateId?: string;
  channelId: number;
  channelCode?: string;
  createTime?: number;
}

/** 短信日志列表行（对齐芋道 SmsLogRespVO）。 */
export interface SmsLogRow {
  id: number;
  channelId?: number;
  channelCode?: string;
  templateId?: number;
  templateCode?: string;
  templateType?: number;
  templateContent?: string;
  templateParams?: Record<string, unknown>;
  apiTemplateId?: string;
  mobile?: string;
  sendStatus?: number;
  sendTime?: number;
  apiSendCode?: string;
  apiSendMsg?: string;
  apiRequestId?: string;
  createTime?: number;
}

/** 邮箱账号列表行（对齐芋道 MailAccountRespVO）。 */
export interface MailAccountRow {
  id: number;
  mail: string;
  username: string;
  password?: string;
  host: string;
  port: number;
  sslEnable: boolean;
  starttlsEnable?: boolean;
  timeout?: number;
  createTime?: number;
}

/** 邮件模板列表行（对齐芋道 MailTemplateRespVO）。 */
export interface MailTemplateRow {
  id: number;
  name: string;
  code: string;
  accountId: number;
  nickname?: string;
  title?: string;
  content?: string;
  params?: string[];
  status: number;
  remark?: string;
  createTime?: number;
}

/** 邮件记录列表行（对齐芋道 MailLogRespVO）。 */
export interface MailLogRow {
  id: number;
  userId?: number;
  userType?: number;
  toMails?: string;
  ccMails?: string;
  bccMails?: string;
  subject?: string;
  content?: string;
  templateId?: number;
  templateCode?: string;
  sendStatus?: number;
  sendTime?: number;
  sendMessageId?: string;
  createTime?: number;
}

/** 站内信模板列表行（对齐芋道 NotifyTemplateRespVO）。 */
export interface NotifyTemplateRow {
  id: number;
  name: string;
  code: string;
  nickname?: string;
  content?: string;
  type: number;
  params?: string[];
  status: number;
  remark?: string;
  createTime?: number;
}

/** 站内信消息列表行（对齐芋道 NotifyMessageRespVO）。 */
export interface NotifyMessageRow {
  id: number;
  userId: number;
  userType?: number;
  templateId?: number;
  templateCode?: string;
  templateNickname?: string;
  templateContent?: string;
  templateType?: number;
  templateParams?: Record<string, unknown>;
  readStatus?: boolean;
  readTime?: number;
  createTime?: number;
}

/** OAuth2 应用列表行（对齐芋道 OAuth2ClientRespVO）。 */
export interface OAuth2ClientRow {
  id: number;
  clientId: string;
  secret: string;
  name: string;
  logo?: string;
  description?: string;
  status: number;
  accessTokenValiditySeconds: number;
  refreshTokenValiditySeconds: number;
  redirectUris?: string[];
  authorizedGrantTypes?: string[];
  scopes?: string[];
  autoApproveScopes?: string[];
  authorities?: string[];
  resourceIds?: string[];
  createTime?: number;
}

/** OAuth2 令牌列表行（对齐芋道 OAuth2AccessTokenRespVO）。 */
export interface OAuth2TokenRow {
  id: number;
  accessToken: string;
  refreshToken?: string;
  userId?: number;
  userType?: number;
  clientId?: string;
  scopes?: string[];
  expiresTime?: number;
  createTime?: number;
}

/** 三方应用列表行（对齐芋道 SocialClientRespVO）。 */
export interface SocialClientRow {
  id: number;
  name: string;
  socialType: number;
  userType: number;
  clientId: string;
  clientSecret: string;
  agentId?: string;
  status: number;
  createTime?: number;
}

/** 三方用户列表行（对齐芋道 SocialUserRespVO）。 */
export interface SocialUserRow {
  id: number;
  userId?: number;
  userType?: number;
  nickname?: string;
  avatar?: string;
  socialType?: number;
  openid?: string;
  unionid?: string;
  createTime?: number;
}

/** 地区树节点（对齐芋道 AreaNodeRespVO）。 */
export interface AreaNode {
  id: number;
  name: string;
  children?: AreaNode[];
}

/** 下拉选项。 */
export interface OptionRow {
  label: string;
  value: number | string;
}
