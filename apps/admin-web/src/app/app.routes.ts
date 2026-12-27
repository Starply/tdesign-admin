import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Route, Routes } from '@angular/router';

import { authGuard } from './core/auth.guard';
import { MenuNode } from './core/models';
import { VIEW_REGISTRY } from './core/view-registry';

/** 把后端菜单树拍平成"有组件"的叶子节点。 */
function flattenMenus(menus: MenuNode[]): MenuNode[] {
  const result: MenuNode[] = [];
  for (const menu of menus) {
    if (menu.children?.length) result.push(...flattenMenus(menu.children));
    else if (menu.component && menu.visible) result.push(menu);
  }
  return result;
}

/** 未迁移页面统一落到占位组件，避免点击后端菜单直接 404。 */
const pendingComponent = () =>
  import('./pages/error/pending.component').then((m) => m.PendingComponent);

/** 刷新页签时的空过渡页，不渲染内容，也不登记页签。 */
@Component({
  selector: 'app-route-refresh',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class RouteRefreshComponent {}

/**
 * 根据后端菜单生成路由表。
 *
 * 与原 Vue 版一致：菜单仍由后端下发，前端只按 component 字符串找到页面组件。
 * 差异：Angular 需要显式组件注册表（VIEW_REGISTRY），不能运行时 glob 扫描；
 * 未注册的菜单走占位页，等页面迁移完成后补注册即可。
 */
export function buildRoutes(menus: MenuNode[]): Routes {
  const viewRoutes: Route[] = flattenMenus(menus)
    .filter(
      (menu) =>
        menu.component && menu.path.replace(/^\/+/, '') !== 'dashboard',
    )
    .map((menu) => ({
      path: menu.path.replace(/^\/+/, ''),
      loadComponent: VIEW_REGISTRY[menu.component as string] ?? pendingComponent,
      data: { title: menu.name, icon: menu.icon, component: menu.component },
    }));

  // 后端菜单里没有“工作台”，但它是登录后的默认落点，固定注册。
  const dashboardRoute: Route = {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
    data: { title: '工作台' },
  };

  return [
    {
      path: 'login',
      loadComponent: () =>
        import('./pages/login/login.component').then((m) => m.LoginComponent),
    },
    {
      path: 'sso',
      loadComponent: () =>
        import('./pages/login/login.component').then((m) => m.LoginComponent),
    },
    {
      path: 'social-login',
      loadComponent: () =>
        import('./pages/login/social-login.component').then(
          (m) => m.SocialLoginComponent,
        ),
    },
    {
      path: '',
      canActivate: [authGuard],
      loadComponent: () =>
        import('./layout/admin-layout.component').then((m) => m.AdminLayoutComponent),
      children: [
        { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
        dashboardRoute,
        // 刷新当前页签时短暂停留的空页面，用于销毁并重建目标页面实例。
        { path: '__refresh', component: RouteRefreshComponent },
        // 后端菜单未单列的任务日志页，由定时任务页跳转进入。
        {
          path: 'infra/job-log',
          loadComponent: () =>
            import('./pages/infra/job/job-log-list.component').then(
              (m) => m.InfraJobLogListComponent,
            ),
          data: { title: '任务日志' },
        },
        // 字典数据由字典管理页带 dictType 跳转进入，后端菜单未单独下发。
        {
          path: 'system/dict/data',
          loadComponent: () =>
            import('./pages/system/dict/dict-data-list.component').then(
              (m) => m.DictDataListComponent,
            ),
          data: { title: '字典数据' },
        },
        // 个人中心：由顶栏用户下拉进入，后端菜单未下发。
        {
          path: 'user/profile',
          loadComponent: () =>
            import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
          data: { title: '个人中心' },
        },
        // 我的站内信：由顶栏消息入口进入，后端菜单未下发。
        {
          path: 'system/notify/my',
          loadComponent: () =>
            import('./pages/system/notify/my-notify-list.component').then(
              (m) => m.MyNotifyListComponent,
            ),
          data: { title: '我的站内信' },
        },
        ...viewRoutes,
        {
          path: '**',
          loadComponent: () =>
            import('./pages/error/not-found.component').then((m) => m.NotFoundComponent),
        },
      ],
    },
    { path: '**', redirectTo: '' },
  ];
}

/** 应用启动时的路由表：登录页 + 空布局，登录成功后再按菜单重置。 */
export const routes: Routes = buildRoutes([]);
