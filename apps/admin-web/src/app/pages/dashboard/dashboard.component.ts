import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TTag } from '@tdesign-ng/components';

import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-dashboard',
  imports: [TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">工作台</h2>
          <p class="page-subtitle">
            页面由后端菜单驱动注册 · 当前用户：{{ auth.user()?.nickname }} ·
            角色：{{ auth.roles().join('、') }}
          </p>
        </div>
        <t-tag theme="primary" variant="light">Angular 22 / zoneless</t-tag>
      </div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-card__label">原前端页面（.vue）</div>
          <div class="stat-card__value">142</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">原前端接口文件</div>
          <div class="stat-card__value">48</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">后端 Controller</div>
          <div class="stat-card__value">55</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">本次 PoC 组件</div>
          <div class="stat-card__value">16</div>
        </div>
      </div>

      <div class="stat-card">
        <h3 style="margin:0 0 12px;font-size:15px;">本次已验证的能力</h3>
        <div style="display:flex;flex-wrap:wrap;gap:12px;">
          <t-tag theme="success" variant="light">TDesign 布局 / 菜单</t-tag>
          <t-tag theme="success" variant="light">表单 + 校验 + 消息</t-tag>
          <t-tag theme="success" variant="light">表格 + 服务端分页</t-tag>
          <t-tag theme="success" variant="light">弹窗表单</t-tag>
          <t-tag theme="success" variant="light">HTTP 拦截器（Token / 租户）</t-tag>
          <t-tag theme="success" variant="light">后端菜单驱动动态路由</t-tag>
          <t-tag theme="success" variant="light">懒加载 + 路由守卫</t-tag>
        </div>
      </div>

      <div class="stat-card">
        <h3 style="margin:0 0 8px;font-size:15px;">访问路径</h3>
        <p class="page-subtitle" style="margin:0;">
          侧边栏「系统管理 → 用户管理 / 角色管理」均为登录后通过
          <code>router.resetConfig(buildRoutes(menus))</code> 动态注册。
          刷新页面时由 <code>provideAppInitializer</code> 先恢复会话再导航。
        </p>
      </div>
    </div>
  `,
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
}
