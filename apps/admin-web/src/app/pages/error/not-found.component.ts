import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TButton } from '@tdesign-ng/components';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink, TButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stat-card" style="padding: 60px; text-align: center;">
      <h2 style="margin: 0 0 8px; font-size: 28px;">404</h2>
      <p class="page-subtitle" style="margin: 0 0 20px;">
        页面不存在，或者当前账号没有该菜单权限。
      </p>
      <t-button theme="primary" routerLink="/dashboard">返回工作台</t-button>
    </div>
  `,
})
export class NotFoundComponent {}
