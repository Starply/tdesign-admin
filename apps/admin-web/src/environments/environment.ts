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
  tenantName: '芋道源码',
};
