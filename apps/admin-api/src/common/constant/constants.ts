/** 请求头：租户编号 */
export const HEADER_TENANT_ID = 'tenant-id';
/** 请求头：访问的租户编号（跨租户访问） */
export const HEADER_VISIT_TENANT_ID = 'visit-tenant-id';
/** 请求头：终端类型 */
export const HEADER_TERMINAL = 'terminal';
/** 请求头：链路追踪编号 */
export const HEADER_TRACE_ID = 'trace-id';

/** 认证头前缀 */
export const AUTHORIZATION_BEARER = 'Bearer';

/** OAuth2 访问令牌在 Redis 中的缓存键，与芋道 Java 端保持一致 */
export const OAUTH2_ACCESS_TOKEN_KEY = 'oauth2_access_token:%s';

/** 分页大小：不分页 */
export const PAGE_SIZE_NONE = -1;
