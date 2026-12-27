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
  dataScopeDeptIds?: number[];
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
  publicKey?: string;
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

/** 配置管理行（对齐芋道 ConfigRespVO）。 */
export interface ConfigRow {
  id: number;
  category: string;
  name: string;
  key: string;
  value: string;
  type: number;
  visible: boolean;
  remark?: string;
  createTime?: number;
}

/** 定时任务列表行（对齐芋道 JobRespVO）。 */
export interface JobRow {
  id: number;
  name: string;
  status: number;
  handlerName: string;
  handlerParam?: string | null;
  cronExpression: string;
  retryCount: number;
  retryInterval: number;
  monitorTimeout: number;
  createTime?: number;
}

/** 定时任务日志行（对齐芋道 JobLogRespVO）。 */
export interface JobLogRow {
  id: number;
  jobId: number;
  handlerName?: string;
  handlerParam?: string;
  cronExpression?: string;
  executeIndex?: number;
  beginTime?: number;
  endTime?: number;
  duration?: number;
  result?: string;
  createTime?: number;
}

/** 文件配置行（对齐芋道 FileConfigRespVO）。 */
export interface FileConfigRow {
  id: number;
  name: string;
  storage: number;
  master: boolean;
  config?: Record<string, unknown>;
  remark?: string;
  createTime?: number;
}

/** 文件列表行（对齐芋道 FileRespVO，主键为雪花 ID 字符串）。 */
export interface FileRow {
  id: string;
  configId?: number;
  name: string;
  path: string;
  url: string;
  size?: number;
  type?: string;
  createTime?: number;
}

/** 数据源配置行（对齐芋道 DataSourceConfigRespVO，id=0 为主数据源）。 */
export interface DataSourceConfigRow {
  id: number;
  name: string;
  url: string;
  username: string;
  password?: string;
  createTime?: number;
}

/** API 访问日志行（对齐芋道 ApiAccessLogRespVO）。 */
export interface ApiAccessLogRow {
  id: number;
  traceId?: string;
  userId?: number;
  userType?: number;
  applicationName?: string;
  requestMethod?: string;
  requestUrl?: string;
  requestParams?: string;
  responseBody?: string;
  userIp?: string;
  userAgent?: string;
  operateModule?: string;
  operateName?: string;
  operateType?: number;
  beginTime?: number;
  endTime?: number;
  duration?: number;
  resultCode?: number;
  resultMsg?: string;
  createTime?: number;
}

/** API 错误日志行（对齐芋道 ApiErrorLogRespVO）。 */
export interface ApiErrorLogRow {
  id: number;
  traceId?: string;
  userId?: number;
  userType?: number;
  applicationName?: string;
  requestMethod?: string;
  requestUrl?: string;
  requestParams?: string;
  userIp?: string;
  userAgent?: string;
  exceptionTime?: number;
  exceptionName?: string;
  exceptionMessage?: string;
  exceptionRootCauseMessage?: string;
  exceptionStackTrace?: string;
  exceptionClassName?: string;
  exceptionFileName?: string;
  exceptionMethodName?: string;
  exceptionLineNumber?: number;
  processStatus?: number;
  processTime?: number;
  processUserId?: number;
  createTime?: number;
}

/** demo01 单表联系人行（对齐芋道 Demo01ContactRespVO）。 */
export interface Demo01ContactRow {
  id: number;
  name: string;
  sex?: number;
  birthday?: number;
  description?: string;
  avatar?: string;
  createTime?: number;
}

/** demo02 树表分类节点（对齐芋道 Demo02CategoryRespVO）。 */
export interface Demo02CategoryRow {
  id: number;
  name: string;
  parentId: number;
  createTime?: number;
  children?: Demo02CategoryRow[];
}

/** demo03 学生行（normal / inner / erp 三种场景结构一致）。 */
export interface Demo03StudentRow {
  id: number;
  name: string;
  sex?: number;
  birthday?: number;
  description?: string;
  createTime?: number;
}

/** demo03 子表课程。 */
export interface Demo03CourseRow {
  id?: number;
  studentId?: number;
  name: string;
  score?: number;
}

/** demo03 子表成绩。 */
export interface Demo03GradeRow {
  id?: number;
  studentId?: number;
  name: string;
  teacher: string;
}

/** 代码生成表配置行（对齐芋道 CodegenTableRespVO）。 */
export interface CodegenTableRow {
  id: number;
  scene?: number;
  tableName: string;
  tableComment?: string;
  remark?: string;
  moduleName?: string;
  businessName?: string;
  className?: string;
  classComment?: string;
  author?: string;
  templateType?: number;
  frontType?: number;
  createTime?: number;
}

/** 数据库中可导入的表。 */
export interface CodegenDbTableRow {
  name: string;
  comment?: string;
}

/** 代码生成列配置（对齐芋道 CodegenColumnRespVO）。 */
export interface CodegenColumnRow {
  id: number;
  tableId?: number;
  columnName: string;
  dataType?: string;
  columnComment?: string;
  nullable?: boolean;
  primaryKey?: boolean;
  ordinalPosition?: number;
  javaType?: string;
  javaField?: string;
  htmlType?: string;
}

/** 代码生成预览文件。 */
export interface CodegenPreviewFile {
  filePath: string;
  code: string;
}

/** Redis 命令统计（对齐芋道 RedisMonitorRespVO.CommandStat）。 */
export interface RedisCommandStat {
  command: string;
  calls?: number;
  usec?: number;
}

/** Redis 监控信息（对齐芋道 RedisMonitorRespVO，info 为 INFO 命令的键值对）。 */
export interface RedisMonitorInfo {
  info: Record<string, string>;
  dbSize: number;
  commandStats: RedisCommandStat[];
}

/** 下拉选项。 */
export interface OptionRow {
  label: string;
  value: number | string;
}
