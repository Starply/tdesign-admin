import { Type } from '@angular/core';

/**
 * 后端菜单 component 字符串 -> 懒加载组件。
 *
 * 对应原 Vue 版 `import.meta.glob('../views/**')` + `registerComponent`：
 * Angular 不能运行时按字符串扫描目录，必须显式登记。
 * 迁移时这张表由脚本按 views 目录生成即可。
 */
export const VIEW_REGISTRY: Record<string, () => Promise<Type<unknown>>> = {
  'dashboard/index': () =>
    import('../pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  'system/user/index': () =>
    import('../pages/system/user/user-list.component').then((m) => m.UserListComponent),
  'system/role/index': () =>
    import('../pages/system/role/role-list.component').then((m) => m.RoleListComponent),
  'system/menu/index': () =>
    import('../pages/system/menu/menu-list.component').then((m) => m.MenuListComponent),
  'system/dept/index': () =>
    import('../pages/system/dept/dept-list.component').then((m) => m.DeptListComponent),
  'system/post/index': () =>
    import('../pages/system/post/post-list.component').then((m) => m.PostListComponent),
  'system/dict/index': () =>
    import('../pages/system/dict/dict-type-list.component').then((m) => m.DictTypeListComponent),
  'system/dict/data': () =>
    import('../pages/system/dict/dict-data-list.component').then((m) => m.DictDataListComponent),
  'system/notice/index': () =>
    import('../pages/system/notice/notice-list.component').then((m) => m.NoticeListComponent),
  'system/tenant/index': () =>
    import('../pages/system/tenant/tenant-list.component').then((m) => m.TenantListComponent),
  'system/tenantPackage/index': () =>
    import('../pages/system/tenant-package/tenant-package-list.component').then(
      (m) => m.TenantPackageListComponent,
    ),
  'system/operatelog/index': () =>
    import('../pages/system/log/operate-log-list.component').then(
      (m) => m.OperateLogListComponent,
    ),
  'system/loginlog/index': () =>
    import('../pages/system/log/login-log-list.component').then(
      (m) => m.LoginLogListComponent,
    ),
  'system/sms/channel/index': () =>
    import('../pages/system/sms/sms-channel-list.component').then(
      (m) => m.SmsChannelListComponent,
    ),
  'system/sms/template/index': () =>
    import('../pages/system/sms/sms-template-list.component').then(
      (m) => m.SmsTemplateListComponent,
    ),
  'system/sms/log/index': () =>
    import('../pages/system/sms/sms-log-list.component').then(
      (m) => m.SmsLogListComponent,
    ),
  'system/mail/account/index': () =>
    import('../pages/system/mail/mail-account-list.component').then(
      (m) => m.MailAccountListComponent,
    ),
  'system/mail/template/index': () =>
    import('../pages/system/mail/mail-template-list.component').then(
      (m) => m.MailTemplateListComponent,
    ),
  'system/mail/log/index': () =>
    import('../pages/system/mail/mail-log-list.component').then(
      (m) => m.MailLogListComponent,
    ),
  'system/notify/template/index': () =>
    import('../pages/system/notify/notify-template-list.component').then(
      (m) => m.NotifyTemplateListComponent,
    ),
  'system/notify/message/index': () =>
    import('../pages/system/notify/notify-message-list.component').then(
      (m) => m.NotifyMessageListComponent,
    ),
  'system/oauth2/client/index': () =>
    import('../pages/system/oauth2/oauth2-client-list.component').then(
      (m) => m.OAuth2ClientListComponent,
    ),
  'system/oauth2/token/index': () =>
    import('../pages/system/oauth2/oauth2-token-list.component').then(
      (m) => m.OAuth2TokenListComponent,
    ),
  'system/social/client/index.vue': () =>
    import('../pages/system/social/social-client-list.component').then(
      (m) => m.SocialClientListComponent,
    ),
  'system/social/user/index.vue': () =>
    import('../pages/system/social/social-user-list.component').then(
      (m) => m.SocialUserListComponent,
    ),
  'system/area/index': () =>
    import('../pages/system/area/area-list.component').then(
      (m) => m.AreaListComponent,
    ),
  'infra/config/index': () =>
    import('../pages/infra/config/config-list.component').then(
      (m) => m.InfraConfigListComponent,
    ),
  'infra/job/index': () =>
    import('../pages/infra/job/job-list.component').then(
      (m) => m.InfraJobListComponent,
    ),
  'infra/fileConfig/index': () =>
    import('../pages/infra/file/file-config-list.component').then(
      (m) => m.InfraFileConfigListComponent,
    ),
  'infra/file/index': () =>
    import('../pages/infra/file/file-list.component').then(
      (m) => m.InfraFileListComponent,
    ),
  'infra/dataSourceConfig/index': () =>
    import('../pages/infra/datasource/data-source-list.component').then(
      (m) => m.InfraDataSourceListComponent,
    ),
  'infra/apiAccessLog/index': () =>
    import('../pages/infra/log/api-access-log-list.component').then(
      (m) => m.InfraApiAccessLogListComponent,
    ),
  'infra/apiErrorLog/index': () =>
    import('../pages/infra/log/api-error-log-list.component').then(
      (m) => m.InfraApiErrorLogListComponent,
    ),
  'infra/codegen/index': () =>
    import('../pages/infra/codegen/codegen-list.component').then(
      (m) => m.InfraCodegenListComponent,
    ),
  'infra/demo/demo01/index': () =>
    import('../pages/infra/demo/demo01-list.component').then(
      (m) => m.InfraDemo01ListComponent,
    ),
  'infra/demo/demo02/index': () =>
    import('../pages/infra/demo/demo02-list.component').then(
      (m) => m.InfraDemo02ListComponent,
    ),
  'infra/demo/demo03/normal/index': () =>
    import('../pages/infra/demo/demo03-list.component').then(
      (m) => m.InfraDemo03ListComponent,
    ),
  'infra/demo/demo03/inner/index': () =>
    import('../pages/infra/demo/demo03-list.component').then(
      (m) => m.InfraDemo03ListComponent,
    ),
  'infra/demo/demo03/erp/index': () =>
    import('../pages/infra/demo/demo03-erp-list.component').then(
      (m) => m.InfraDemo03ErpListComponent,
    ),
  'infra/build/index': () =>
    import('../pages/infra/build/build.component').then(
      (m) => m.InfraBuildComponent,
    ),
  'infra/swagger/index': () =>
    import('../pages/infra/monitor/swagger.component').then(
      (m) => m.InfraSwaggerComponent,
    ),
  'infra/druid/index': () =>
    import('../pages/infra/monitor/druid.component').then(
      (m) => m.InfraDruidComponent,
    ),
  'infra/redis/index': () =>
    import('../pages/infra/monitor/redis.component').then(
      (m) => m.InfraRedisComponent,
    ),
  'infra/server/index': () =>
    import('../pages/infra/monitor/external-monitor.component').then(
      (m) => m.InfraExternalMonitorComponent,
    ),
  'infra/skywalking/index': () =>
    import('../pages/infra/monitor/external-monitor.component').then(
      (m) => m.InfraExternalMonitorComponent,
    ),
  'infra/sse/index': () =>
    import('../pages/infra/sse/sse.component').then(
      (m) => m.InfraSseComponent,
    ),
  'infra/webSocket/index': () =>
    import('../pages/infra/websocket/websocket.component').then(
      (m) => m.InfraWebSocketComponent,
    ),
};
