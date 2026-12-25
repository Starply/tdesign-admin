import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  TButton,
  TCheckbox,
  TForm,
  TFormItem,
  TInput,
  TMessageService,
  TTag,
} from '@tdesign-ng/components';
import type { FormRules } from '@tdesign-ng/components';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';

const REMEMBER_KEY = 'tdesign-admin.login.username';

function readRememberedUsername(): string | null {
  try {
    return localStorage.getItem(REMEMBER_KEY);
  } catch {
    return null;
  }
}

@Component({
  selector: 'app-login',
  imports: [FormsModule, TCheckbox, TForm, TFormItem, TInput, TButton, TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="auth-page">
      <section class="auth-hero">
        <div class="auth-hero__brand">
          <span class="auth-logo">Y</span>
          <div>
            <div class="auth-brand">芋道管理后台</div>
            <div class="auth-brand__sub">Angular 22 · tdesign-ng</div>
          </div>
        </div>

        <div class="auth-hero__body">
          <h1>企业级后台的<br />Angular 复写验证</h1>
          <p>真实 Java 后端、后端菜单驱动路由，统一 CRUD 与多页签等框架能力已就绪。</p>
          <ul>
            <li>后端菜单动态注册路由</li>
            <li>统一 CRUD / 多页签 / 主题令牌</li>
            <li>权限指令与字典基础设施</li>
          </ul>
        </div>

        <div class="auth-hero__footer">© 2026 芋道管理后台 · Angular 版</div>
      </section>

      <section class="auth-panel">
        <div class="auth-panel__top">
          <t-tag theme="success" variant="light">{{ tenantName }}</t-tag>
          <t-button variant="text" theme="default" (click)="toggleDark()">
            {{ dark() ? '亮色模式' : '暗色模式' }}
          </t-button>
        </div>

        <div class="auth-form">
          <h2 class="auth-title">欢迎回来</h2>
          <p class="auth-desc">请使用租户账号登录，登录后按权限加载菜单。</p>

          <t-form [rules]="rules" [labelWidth]="64" (submit)="login()">
            <t-form-item label="账号" name="username">
              <t-input
                name="username"
                size="large"
                placeholder="请输入账号"
                autocomplete="username"
                autofocus
                [ngModel]="username()"
                (ngModelChange)="username.set($event)"
              />
            </t-form-item>
            <t-form-item label="密码" name="password">
              <t-input
                name="password"
                size="large"
                type="password"
                placeholder="请输入密码"
                autocomplete="current-password"
                [ngModel]="password()"
                (ngModelChange)="password.set($event)"
                (enter)="login()"
              />
            </t-form-item>
            <t-form-item>
              <div class="auth-options">
                <t-checkbox
                  label="记住账号"
                  [checked]="remember()"
                  (checkedChange)="remember.set($event)"
                />
                <t-button variant="text" theme="primary" (click)="fillDemo()">
                  使用演示账号
                </t-button>
              </div>
            </t-form-item>
            <t-form-item>
              <t-button
                type="submit"
                theme="primary"
                size="large"
                block
                [loading]="loading()"
              >
                登 录
              </t-button>
            </t-form-item>
          </t-form>

          <div class="auth-hint">
            <div>演示账号：<strong>admin</strong> / <strong>admin123</strong></div>
            <div>需先启动后端服务（默认 http://127.0.0.1:48080）。</div>
          </div>
        </div>

        <div class="auth-panel__footer">
          <span>PoC 验证环境</span>
          <span>v0.1.0</span>
        </div>
      </section>
    </div>
  `,
  styles: [
    `
      .auth-page {
        display: flex;
        min-height: 100vh;
        background: var(--app-bg);
      }

      .auth-hero {
        display: flex;
        width: 46%;
        max-width: 640px;
        flex-direction: column;
        justify-content: space-between;
        padding: 48px;
        background:
          radial-gradient(circle at 18% 16%, rgb(255 255 255 / 20%), transparent 42%),
          linear-gradient(
            160deg,
            color-mix(in srgb, var(--app-brand) 92%, #000),
            color-mix(in srgb, var(--app-brand) 55%, #00a870)
          );
        color: #fff;
      }

      .auth-hero__brand {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .auth-logo {
        display: inline-flex;
        width: 42px;
        height: 42px;
        align-items: center;
        justify-content: center;
        border-radius: 10px;
        background: rgb(255 255 255 / 18%);
        font-size: 20px;
        font-weight: 700;
      }

      .auth-brand {
        font-size: 17px;
        font-weight: 600;
      }

      .auth-brand__sub {
        color: rgb(255 255 255 / 65%);
        font-size: 12px;
      }

      .auth-hero__body h1 {
        margin: 0;
        font-size: 34px;
        line-height: 1.3;
        font-weight: 600;
      }

      .auth-hero__body p {
        margin: 16px 0 0;
        max-width: 420px;
        color: rgb(255 255 255 / 78%);
        font-size: 14px;
        line-height: 1.7;
      }

      .auth-hero__body ul {
        margin: 28px 0 0;
        padding: 0;
        list-style: none;
      }

      .auth-hero__body li {
        position: relative;
        margin-bottom: 12px;
        padding-left: 24px;
        font-size: 14px;
      }

      .auth-hero__body li::before {
        position: absolute;
        left: 0;
        content: '✓';
        color: rgb(255 255 255 / 85%);
        font-weight: 700;
      }

      .auth-hero__footer {
        color: rgb(255 255 255 / 55%);
        font-size: 12px;
      }

      .auth-panel {
        position: relative;
        display: flex;
        flex: 1;
        flex-direction: column;
        justify-content: center;
        padding: 40px 24px;
      }

      .auth-panel__top {
        position: absolute;
        top: 24px;
        right: 32px;
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .auth-form {
        width: 100%;
        max-width: 380px;
        margin: 0 auto;
      }

      .auth-title {
        margin: 0;
        font-size: 26px;
        font-weight: 600;
      }

      .auth-desc {
        margin: 8px 0 28px;
        color: var(--app-text-secondary);
        font-size: 13px;
      }

      .auth-options {
        display: flex;
        width: 100%;
        align-items: center;
        justify-content: space-between;
      }

      .auth-hint {
        margin-top: 20px;
        padding: 12px 14px;
        border-radius: 6px;
        background: var(--app-bg);
        color: var(--app-text-secondary);
        font-size: 12px;
        line-height: 1.8;
      }

      .auth-panel__footer {
        position: absolute;
        bottom: 20px;
        left: 0;
        right: 0;
        display: flex;
        justify-content: center;
        gap: 12px;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }

      @media (max-width: 960px) {
        .auth-hero {
          display: none;
        }

        .auth-panel__top {
          top: 16px;
          right: 16px;
        }
      }
    `,
  ],
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly message = inject(TMessageService);

  readonly tenantName = environment.tenantName;
  readonly dark = this.theme.dark;
  readonly username = signal(readRememberedUsername() ?? 'admin');
  readonly password = signal('');
  readonly remember = signal(true);
  readonly loading = signal(false);

  readonly rules: FormRules = {
    username: [{ required: true, message: '请输入账号' }],
    password: [{ required: true, message: '请输入密码' }],
  };

  async login(): Promise<void> {
    const username = this.username().trim();
    if (!username || !this.password()) {
      this.message.warning('请输入账号和密码');
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.login(username, this.password());
      this.persistUsername(username);
      const redirect = this.route.snapshot.queryParamMap.get('redirect');
      const target = redirect?.startsWith('/') && !redirect.startsWith('/login')
        ? redirect
        : '/dashboard';
      await this.router.navigateByUrl(target);
      this.message.success('登录成功');
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '登录失败');
    } finally {
      this.loading.set(false);
    }
  }

  fillDemo(): void {
    this.username.set('admin');
    this.password.set('admin123');
  }

  toggleDark(): void {
    this.theme.toggleDark();
  }

  private persistUsername(username: string): void {
    try {
      if (this.remember()) localStorage.setItem(REMEMBER_KEY, username);
      else localStorage.removeItem(REMEMBER_KEY);
    } catch {
      // 隐私模式下 localStorage 不可用时忽略
    }
  }
}
