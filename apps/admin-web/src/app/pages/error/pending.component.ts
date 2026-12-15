import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TButton, TTag } from '@tdesign-ng/components';

/** 后端菜单已配置、但 Angular 版页面还没迁移时的占位页。 */
@Component({
  selector: 'app-pending',
  imports: [RouterLink, TButton, TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stat-card" style="padding: 60px; text-align: center;">
      <t-tag theme="warning" variant="light">页面待迁移</t-tag>
      <h2 style="margin: 12px 0 8px; font-size: 24px;">{{ title }}</h2>
      <p class="page-subtitle" style="margin: 0 0 6px;">
        该菜单已在后端配置，Angular 版页面还没实现。
      </p>
      <p class="page-subtitle" style="margin: 0 0 20px;">
        组件路径：{{ componentPath }}
      </p>
      <t-button theme="primary" routerLink="/dashboard">返回工作台</t-button>
    </div>
  `,
})
export class PendingComponent {
  private readonly route = inject(ActivatedRoute);

  readonly title = String(this.route.snapshot.data['title'] ?? '待迁移页面');
  readonly componentPath = String(this.route.snapshot.data['component'] ?? '');
}
