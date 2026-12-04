import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  TButton,
  TForm,
  TFormItem,
  TInput,
  TMessageService,
} from '@tdesign-ng/components';
import type { FormRules } from '@tdesign-ng/components';

import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, TForm, TFormItem, TInput, TButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="login-page">
      <div class="login-card">
        <h1 class="login-title">芋道管理后台</h1>
        <p class="login-desc">
          Angular 22 + tdesign-ng 0.2.0 复写可行性验证。<br />
          默认通过 dev-server 代理连接本地 47080 的 Java 后端，登录后按后端菜单动态注册路由。
        </p>

        <t-form [rules]="rules" [labelWidth]="72" (submit)="login()">
          <t-form-item label="账号" name="username">
            <t-input
              name="username"
              placeholder="请输入账号"
              [ngModel]="username()"
              (ngModelChange)="username.set($event)"
            />
          </t-form-item>
          <t-form-item label="密码" name="password">
            <t-input
              name="password"
              type="password"
              placeholder="请输入密码"
              [ngModel]="password()"
              (ngModelChange)="password.set($event)"
            />
          </t-form-item>
          <t-form-item>
            <t-button
              type="submit"
              theme="primary"
              block
              [loading]="loading()"
            >
              登 录
            </t-button>
          </t-form-item>
        </t-form>

        <div class="login-hint">
          演示账号：<strong>admin</strong> / <strong>admin123</strong><br />
          无后端时访问 <code>/login?mock=1</code> 使用内置 Mock 数据。
        </div>
        <div class="login-footer">
          <span>PoC 验证环境</span>
          <span>v0.1.0</span>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly message = inject(TMessageService);

  readonly username = signal('admin');
  readonly password = signal('admin123');
  readonly loading = signal(false);

  readonly rules: FormRules = {
    username: [{ required: true, message: '请输入账号' }],
    password: [{ required: true, message: '请输入密码' }],
  };

  async login(): Promise<void> {
    if (!this.username().trim() || !this.password()) {
      this.message.warning('请输入账号和密码');
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.login(this.username().trim(), this.password());
      const redirect = this.route.snapshot.queryParamMap.get('redirect');
      const target = redirect?.startsWith('/') ? redirect : '/dashboard';
      await this.router.navigateByUrl(target);
      this.message.success('登录成功');
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '登录失败');
    } finally {
      this.loading.set(false);
    }
  }
}
