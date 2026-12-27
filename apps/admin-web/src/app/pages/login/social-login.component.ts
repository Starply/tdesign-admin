import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TButton, TInput, TMessageService } from '@tdesign-ng/components';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';

function resolveRedirect(raw: string | null): string {
  if (raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/login')) {
    return raw;
  }
  return '/dashboard';
}

function normalizeError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { msg?: string } | null;
    return body?.msg || fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/**
 * 社交登录回调页（/social-login）。
 * 已绑定的社交账号直接换取令牌；未绑定时展示账号密码表单，登录成功后由后端完成绑定。
 */
@Component({
  selector: 'app-social-login',
  imports: [FormsModule, TButton, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="social-page">
      <section class="social-card">
        <div class="social-brand">
          <span class="social-logo">Y</span>
          <div>
            <div class="social-title">{{ t('login.brand') }}</div>
            <div class="social-sub">{{ t('social.subTitle') }}</div>
          </div>
        </div>

        @if (loading()) {
          <p class="social-tip">{{ t('social.processing') }}</p>
        } @else if (error()) {
          <p class="social-error">{{ error() }}</p>
        }

        @if (!loading()) {
          @if (canBind()) {
            <div class="social-bind">
              <p class="social-tip">{{ t('social.bindTip') }}</p>
              <div class="field">
                <t-input
                  size="large"
                  [placeholder]="t('login.tenantPlaceholder')"
                  [ngModel]="tenantName()"
                  (ngModelChange)="tenantName.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  [placeholder]="t('login.usernamePlaceholder')"
                  autocomplete="username"
                  [ngModel]="username()"
                  (ngModelChange)="username.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  type="password"
                  [placeholder]="t('login.passwordPlaceholder')"
                  autocomplete="current-password"
                  [ngModel]="password()"
                  (ngModelChange)="password.set($event)"
                  (enter)="bindAndLogin()"
                />
              </div>
              <t-button
                theme="primary"
                size="large"
                block
                [loading]="submitting()"
                (click)="bindAndLogin()"
              >
                {{ t('social.bindSubmit') }}
              </t-button>
              <t-button class="back-btn" size="large" block (click)="backToLogin()">
                {{ t('social.backLogin') }}
              </t-button>
            </div>
          } @else {
            <t-button size="large" block (click)="backToLogin()">
              {{ t('social.backLogin') }}
            </t-button>
          }
        }
      </section>
    </div>
  `,
  styles: [
    `
      .social-page {
        display: flex;
        min-height: 100vh;
        align-items: center;
        justify-content: center;
        padding: 24px;
        background: var(--app-bg);
      }

      .social-card {
        width: 100%;
        max-width: 420px;
        padding: 28px;
        border: 1px solid var(--app-card-border);
        border-radius: 10px;
        background: var(--app-card-bg);
        box-shadow: var(--layout-shadow);
      }

      .social-brand {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-bottom: 20px;
      }

      .social-logo {
        display: inline-flex;
        width: 40px;
        height: 40px;
        align-items: center;
        justify-content: center;
        border-radius: 10px;
        background: var(--app-brand);
        color: #fff;
        font-size: 18px;
        font-weight: 700;
      }

      .social-title {
        font-size: 17px;
        font-weight: 600;
      }

      .social-sub {
        color: var(--app-text-secondary);
        font-size: 12px;
      }

      .social-tip {
        margin: 0 0 14px;
        color: var(--app-text-secondary);
        font-size: 13px;
        line-height: 1.7;
      }

      .social-error {
        margin: 0 0 14px;
        padding: 10px 12px;
        border-radius: 6px;
        background: color-mix(in srgb, #d54941 12%, transparent);
        color: #d54941;
        font-size: 13px;
        line-height: 1.6;
      }

      .field {
        margin-bottom: 14px;
      }

      .social-card t-input {
        display: block;
        width: 100%;
      }

      :host ::ng-deep .social-card .t-input__wrap {
        width: 100%;
      }

      .back-btn {
        margin-top: 10px;
      }
    `,
  ],
})
export class SocialLoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly message = inject(TMessageService);

  readonly t = (key: string, params?: Record<string, string | number>) =>
    this.i18n.t(key, params);
  readonly loading = signal(true);
  readonly canBind = signal(false);
  readonly error = signal('');
  readonly submitting = signal(false);
  readonly tenantName = signal(environment.tenantName);
  readonly username = signal('');
  readonly password = signal('');

  private socialType = 0;
  private socialCode = '';
  private socialState = '';
  private redirect = '/dashboard';

  ngOnInit(): void {
    const raw = new URLSearchParams(location.search);
    let decoded: URLSearchParams | null = null;
    try {
      decoded = new URL(decodeURIComponent(location.href)).searchParams;
    } catch {
      decoded = null;
    }
    const type = decoded?.get('type') ?? raw.get('type') ?? '';
    this.redirect = resolveRedirect(decoded?.get('redirect') ?? raw.get('redirect'));
    this.socialCode = raw.get('code') || raw.get('authCode') || decoded?.get('code') || '';
    this.socialState = raw.get('state') ?? decoded?.get('state') ?? '';
    this.socialType = Number(type);

    // 清理地址栏里的授权码，仅保留登录后的回跳地址
    try {
      window.history.replaceState(
        window.history.state,
        '',
        `/social-login?redirect=${encodeURIComponent(this.redirect)}`,
      );
    } catch {
      // 忽略地址清理失败
    }

    if (!this.socialType || !this.socialCode || !this.socialState) {
      this.loading.set(false);
      this.error.set(this.t('social.paramsError'));
      return;
    }
    this.canBind.set(true);
    void this.trySocialLogin();
  }

  async bindAndLogin(): Promise<void> {
    if (this.submitting()) return;
    const tenantName = this.tenantName().trim();
    const username = this.username().trim();
    const password = this.password();
    if (!tenantName) {
      this.message.warning(this.t('login.tenantRequired'));
      return;
    }
    if (!username || !password) {
      this.message.warning(this.t('login.credentialsRequired'));
      return;
    }

    this.submitting.set(true);
    try {
      const social =
        this.socialType && this.socialCode && this.socialState
          ? {
              socialType: this.socialType,
              socialCode: this.socialCode,
              socialState: this.socialState,
            }
          : {};
      await this.auth.login(username, password, { tenantName, ...social });
      this.message.success(this.t('social.bindSuccess'));
      await this.finishNavigation();
    } catch (error) {
      this.error.set(normalizeError(error, this.t('social.bindFailed')));
    } finally {
      this.submitting.set(false);
    }
  }

  backToLogin(): void {
    void this.router.navigate(['/login'], {
      queryParams: { redirect: this.redirect },
    });
  }

  private async trySocialLogin(): Promise<void> {
    try {
      await this.auth.socialLogin(this.socialType, this.socialCode, this.socialState);
      this.message.success(this.t('social.success'));
      await this.finishNavigation();
    } catch (error) {
      this.error.set(normalizeError(error, this.t('social.failed')));
      this.loading.set(false);
    }
  }

  private async finishNavigation(): Promise<void> {
    if (this.redirect.startsWith('/sso')) {
      window.location.assign(this.redirect);
      return;
    }
    await this.router.navigateByUrl(this.redirect, { replaceUrl: true });
  }
}
