/**
 * 前端运行配置。
 *
 * - useMock 默认关闭，直接通过 dev-server 代理连接本地 47080 的 Java 后端；
 * - 没有后端时，访问 `http://127.0.0.1:4200/login?mock=1` 可打开内置 Mock；
 * - 联调后端地址在 proxy.conf.json 中维护。
 */
export const environment = {
  production: false,
  useMock: false,
  apiBase: '/admin-api',
  /** 后端根地址，用于 Swagger / Druid 的 iframe 与 WebSocket 直连。 */
  backendBase: 'http://127.0.0.1:48080',
  /** 以下外部监控页面默认未部署，配置地址后对应页面会嵌入 iframe。 */
  adminServerUrl: '',
  skywalkingUrl: '',
  tenantName: '芋道源码',
};
