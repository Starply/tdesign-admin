/**
 * 前端运行配置。
 *
 * - 直接通过 dev-server 代理连接本地 48080 的 Java 后端；
 * - 联调后端地址在 proxy.conf.json 中维护。
 */
export const environment = {
  production: false,
  apiBase: '/admin-api',
  /** 后端根地址，用于 Swagger / Druid 的 iframe 与 WebSocket 直连。 */
  backendBase: 'http://127.0.0.1:48080',
  /** 以下外部监控页面默认未部署，配置地址后对应页面会嵌入 iframe。 */
  adminServerUrl: '',
  skywalkingUrl: '',
  tenantName: '芋道源码',
};
