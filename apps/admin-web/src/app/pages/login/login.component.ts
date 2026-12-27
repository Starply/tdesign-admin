import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  TButton,
  TCheckbox,
  TDivider,
  TInput,
  TMessageService,
  TQRCode,
  TTag,
} from '@tdesign-ng/components';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/auth.service';
import { ThemeService } from '../../core/theme.service';

const USERNAME_KEY = 'tdesign-admin.login.username';
const TENANT_KEY = 'tdesign-admin.login.tenant';

type LoginMode = 'login' | 'mobile' | 'qrcode' | 'register' | 'reset' | 'sso';

interface SocialItem {
  type: number;
  label: string;
  short: string;
  color: string;
}

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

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

function isUnauthorized(error: unknown): boolean {
  if (error instanceof HttpErrorResponse && error.status === 401) return true;
  const body = (error as { error?: { code?: number } } | null)?.error;
  if (body?.code === 401) return true;
  return error instanceof Error && error.message.includes('未登录');
}

@Component({
  selector: 'app-login',
  imports: [FormsModule, TButton, TCheckbox, TDivider, TInput, TQRCode, TTag],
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
          <h1>欢迎使用<br />芋道管理系统</h1>
          <p>接通真实 Java 后端、后端菜单驱动路由，统一 CRUD 与多页签等框架能力已就绪。</p>
          <ul>
            <li>账号密码 / 手机短信登录</li>
            <li>二维码扫码 / 第三方社交登录</li>
            <li>注册、找回密码与 OAuth2 授权</li>
          </ul>
        </div>

        <div class="auth-hero__footer">© 2026 芋道管理后台 · Angular 版</div>
      </section>

      <section class="auth-panel">
        <div class="auth-panel__top">
          <t-tag theme="success" variant="light">{{ tenantName().trim() || '未填写租户' }}</t-tag>
          <t-button variant="text" theme="default" (click)="toggleDark()">
            {{ dark() ? '亮色模式' : '暗色模式' }}
          </t-button>
        </div>

        <div class="auth-form">
          @switch (mode()) {
            @case ('login') {
              <h2 class="auth-title">欢迎回来</h2>
              <p class="auth-desc">请使用租户账号登录，登录后按权限加载菜单。</p>

              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入租户名称"
                  autocomplete="organization"
                  [ngModel]="tenantName()"
                  (ngModelChange)="tenantName.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入账号"
                  autocomplete="username"
                  autofocus
                  [ngModel]="username()"
                  (ngModelChange)="username.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  type="password"
                  placeholder="请输入密码"
                  autocomplete="current-password"
                  [ngModel]="password()"
                  (ngModelChange)="password.set($event)"
                  (enter)="login()"
                />
              </div>

              <div class="auth-options">
                <t-checkbox
                  label="记住账号"
                  [checked]="remember()"
                  (checkedChange)="remember.set($event)"
                />
                <t-button variant="text" theme="primary" size="small" (click)="setMode('reset')">
                  忘记密码？
                </t-button>
              </div>

              <t-button
                theme="primary"
                size="large"
                block
                [loading]="loading()"
                (click)="login()"
              >
                登 录
              </t-button>

              <div class="auth-secondary-actions">
                <t-button size="medium" [disabled]="loading()" (click)="setMode('mobile')">
                  手机登录
                </t-button>
                <t-button size="medium" [disabled]="loading()" (click)="setMode('qrcode')">
                  二维码登录
                </t-button>
                <t-button size="medium" [disabled]="loading()" (click)="setMode('register')">
                  注册账号
                </t-button>
              </div>

              <t-divider>其他登录</t-divider>
              <div class="social-row">
                @for (item of socialList; track item.label) {
                  <button
                    type="button"
                    class="social-btn"
                    [title]="item.label"
                    [attr.aria-label]="item.label"
                    [style.color]="item.color"
                    [disabled]="loading()"
                    (click)="socialLogin(item)"
                  >
                    {{ item.short }}
                  </button>
                }
              </div>

              <div class="auth-hint">
                <div>
                  演示账号：<strong>admin</strong> / <strong>admin123</strong>
                  <t-button variant="text" theme="primary" size="small" (click)="fillDemo()">
                    一键填入
                  </t-button>
                </div>
                <div>需先启动后端服务（默认 http://127.0.0.1:48080）。</div>
              </div>
            }

            @case ('mobile') {
              <h2 class="auth-title">手机登录</h2>
              <p class="auth-desc">使用绑定手机号和短信验证码快速登录。</p>

              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入租户名称"
                  [ngModel]="tenantName()"
                  (ngModelChange)="tenantName.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入手机号"
                  autocomplete="tel"
                  [ngModel]="mobile()"
                  (ngModelChange)="mobile.set($event)"
                />
              </div>
              <div class="field code-row">
                <t-input
                  size="large"
                  placeholder="请输入验证码"
                  autocomplete="one-time-code"
                  [ngModel]="smsCode()"
                  (ngModelChange)="smsCode.set($event)"
                  (enter)="loginBySms()"
                />
                <t-button
                  size="large"
                  variant="outline"
                  [loading]="smsSending()"
                  [disabled]="mobileCountdown() > 0"
                  (click)="sendMobileCode()"
                >
                  {{ mobileCountdown() > 0 ? mobileCountdown() + ' 秒' : '获取验证码' }}
                </t-button>
              </div>

              <t-button
                theme="primary"
                size="large"
                block
                [loading]="loading()"
                (click)="loginBySms()"
              >
                登 录
              </t-button>
              <t-button
                class="back-btn"
                size="large"
                block
                [disabled]="loading()"
                (click)="setMode('login')"
              >
                返回账号登录
              </t-button>
            }

            @case ('qrcode') {
              <h2 class="auth-title">扫码登录</h2>
              <p class="auth-desc">请使用管理后台手机端扫一扫，并确认登录。</p>

              <div class="qr-card">
                <t-qrcode
                  [value]="qrTicket()?.qrContent ?? ''"
                  [size]="200"
                  [status]="qrStatus()"
                  (refresh)="startQrcode()"
                />
                @if (qrError()) {
                  <p class="qr-tip qr-tip--error">{{ qrError() }}</p>
                  <t-button variant="outline" size="small" (click)="startQrcode()">
                    刷新二维码
                  </t-button>
                } @else {
                  <p class="qr-tip">
                    {{ qrTicket() ? '二维码有效期 ' + qrTicket()!.expiresIn + ' 秒' : '正在生成二维码…' }}
                  </p>
                }
              </div>

              <t-button class="back-btn" size="large" block (click)="setMode('login')">
                返回账号登录
              </t-button>
            }

            @case ('register') {
              <h2 class="auth-title">注册账号</h2>
              <p class="auth-desc">填写账号信息，注册成功后自动登录系统。</p>

              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入租户名称"
                  [ngModel]="tenantName()"
                  (ngModelChange)="tenantName.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入账号（4-30 位数字或字母）"
                  autocomplete="username"
                  [ngModel]="regUsername()"
                  (ngModelChange)="regUsername.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入昵称"
                  [ngModel]="regNickname()"
                  (ngModelChange)="regNickname.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  type="password"
                  placeholder="请输入密码（4-16 位）"
                  autocomplete="new-password"
                  [ngModel]="regPassword()"
                  (ngModelChange)="regPassword.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  type="password"
                  placeholder="请再次输入密码"
                  autocomplete="new-password"
                  [ngModel]="regConfirm()"
                  (ngModelChange)="regConfirm.set($event)"
                  (enter)="register()"
                />
              </div>

              <t-button
                theme="primary"
                size="large"
                block
                [loading]="loading()"
                (click)="register()"
              >
                注 册
              </t-button>
              <t-button
                class="back-btn"
                size="large"
                block
                [disabled]="loading()"
                (click)="setMode('login')"
              >
                已有账号？返回登录
              </t-button>
            }

            @case ('reset') {
              <h2 class="auth-title">忘记密码</h2>
              <p class="auth-desc">通过绑定手机号接收验证码重置登录密码。</p>

              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入租户名称"
                  [ngModel]="tenantName()"
                  (ngModelChange)="tenantName.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  placeholder="请输入手机号"
                  autocomplete="tel"
                  [ngModel]="resetMobile()"
                  (ngModelChange)="resetMobile.set($event)"
                />
              </div>
              <div class="field code-row">
                <t-input
                  size="large"
                  placeholder="请输入验证码"
                  autocomplete="one-time-code"
                  [ngModel]="resetCode()"
                  (ngModelChange)="resetCode.set($event)"
                />
                <t-button
                  size="large"
                  variant="outline"
                  [loading]="smsSending()"
                  [disabled]="resetCountdown() > 0"
                  (click)="sendResetCode()"
                >
                  {{ resetCountdown() > 0 ? resetCountdown() + ' 秒' : '获取验证码' }}
                </t-button>
              </div>
              <div class="field">
                <t-input
                  size="large"
                  type="password"
                  placeholder="请输入新密码（4-16 位）"
                  autocomplete="new-password"
                  [ngModel]="resetPassword()"
                  (ngModelChange)="resetPassword.set($event)"
                />
              </div>
              <div class="field">
                <t-input
                  size="large"
                  type="password"
                  placeholder="请再次输入新密码"
                  autocomplete="new-password"
                  [ngModel]="resetConfirm()"
                  (ngModelChange)="resetConfirm.set($event)"
                  (enter)="submitResetPassword()"
                />
              </div>

              <t-button
                theme="primary"
                size="large"
                block
                [loading]="loading()"
                (click)="submitResetPassword()"
              >
                重置密码
              </t-button>
              <t-button
                class="back-btn"
                size="large"
                block
                [disabled]="loading()"
                (click)="setMode('login')"
              >
                返回账号登录
              </t-button>
            }

            @case ('sso') {
              <h2 class="auth-title">授权登录</h2>
              @if (ssoError()) {
                <p class="auth-desc">{{ ssoError() }}</p>
                <t-button size="large" block (click)="setMode('login')">返回登录</t-button>
              } @else {
                <p class="auth-desc">此第三方应用请求获得以下权限：</p>
                <div class="sso-client">
                  <span class="sso-logo">{{ (ssoClient()?.name || '应').slice(0, 1) }}</span>
                  <span class="sso-name">{{ ssoClient()?.name || '正在加载应用信息…' }}</span>
                </div>

                @if (ssoLoading()) {
                  <p class="auth-desc">正在加载授权信息…</p>
                } @else {
                  <div class="sso-scopes">
                    @for (scope of ssoScopes(); track scope) {
                      <t-checkbox
                        [label]="formatScope(scope)"
                        [checked]="ssoSelected().includes(scope)"
                        (checkedChange)="toggleScope(scope, $event)"
                      />
                    }
                  </div>
                  <div class="sso-actions">
                    <t-button
                      theme="primary"
                      size="large"
                      [loading]="ssoSubmitting()"
                      (click)="authorizeSso(true)"
                    >
                      同意授权
                    </t-button>
                    <t-button
                      size="large"
                      [disabled]="ssoSubmitting()"
                      (click)="authorizeSso(false)"
                    >
                      拒绝
                    </t-button>
                  </div>
                }
              }
            }
          }
        </div>

        <div class="auth-panel__footer">
          <a href="https://doc.iocoder.cn/" target="_blank" rel="noopener">开发指南</a>
          <span>·</span>
          <a href="https://doc.iocoder.cn/video/" target="_blank" rel="noopener">视频教程</a>
          <span>·</span>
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
            color-mix(in srgb, var(--app-brand) 68%, #000)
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
        padding: 56px 24px;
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
        max-width: 400px;
        margin: 0 auto;
      }

      .auth-title {
        margin: 0;
        font-size: 26px;
        font-weight: 600;
      }

      .auth-desc {
        margin: 8px 0 24px;
        color: var(--app-text-secondary);
        font-size: 13px;
      }

      .field {
        margin-bottom: 14px;
      }

      .auth-form t-input {
        display: block;
        width: 100%;
      }

      :host ::ng-deep .auth-form .t-input__wrap {
        width: 100%;
      }

      .auth-form t-button {
        margin-top: 0;
      }

      .auth-options {
        display: flex;
        width: 100%;
        align-items: center;
        justify-content: space-between;
        margin: 2px 0 16px;
      }

      .auth-secondary-actions {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 10px;
        margin-top: 14px;
      }

      .social-row {
        display: flex;
        justify-content: center;
        gap: 22px;
        margin: 4px 0 8px;
      }

      .social-btn {
        width: 38px;
        height: 38px;
        border: 1px solid var(--app-card-border);
        border-radius: 50%;
        background: var(--app-card-bg);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: border-color 0.2s, transform 0.2s;
      }

      .social-btn:hover:not(:disabled) {
        border-color: var(--app-brand);
        transform: translateY(-1px);
      }

      .social-btn:disabled {
        cursor: not-allowed;
        opacity: 0.6;
      }

      .auth-hint {
        margin-top: 18px;
        padding: 12px 14px;
        border-radius: 6px;
        background: var(--app-bg);
        color: var(--app-text-secondary);
        font-size: 12px;
        line-height: 1.8;
      }

      .code-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .code-row t-input {
        flex: 1;
        min-width: 0;
      }

      .code-row t-button {
        flex-shrink: 0;
        min-width: 112px;
      }

      .back-btn {
        margin-top: 10px;
      }

      .qr-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        margin-bottom: 18px;
        padding: 24px 16px;
        border: 1px solid var(--app-card-border);
        border-radius: 8px;
        background: var(--app-card-bg);
        text-align: center;
      }

      .qr-tip {
        margin: 0;
        color: var(--app-text-secondary);
        font-size: 13px;
      }

      .qr-tip--error {
        color: #d54941;
      }

      .sso-client {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 16px;
        padding: 12px 14px;
        border: 1px solid var(--app-card-border);
        border-radius: 8px;
        background: var(--app-card-bg);
      }

      .sso-logo {
        display: inline-flex;
        width: 34px;
        height: 34px;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        background: color-mix(in srgb, var(--app-brand) 12%, transparent);
        color: var(--app-brand);
        font-weight: 600;
      }

      .sso-name {
        font-size: 15px;
        font-weight: 600;
      }

      .sso-scopes {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 22px;
      }

      .sso-actions {
        display: grid;
        grid-template-columns: 3fr 2fr;
        gap: 12px;
      }

      .auth-panel__footer {
        position: absolute;
        bottom: 20px;
        left: 0;
        right: 0;
        display: flex;
        justify-content: center;
        gap: 8px;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }

      .auth-panel__footer a {
        color: var(--app-text-secondary);
        text-decoration: none;
      }

      .auth-panel__footer a:hover {
        color: var(--app-brand);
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
export class LoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly message = inject(TMessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly dark = this.theme.dark;
  readonly mode = signal<LoginMode>('login');
  readonly tenantName = signal(readStored(TENANT_KEY) ?? environment.tenantName);
  readonly username = signal(readStored(USERNAME_KEY) ?? 'admin');
  readonly password = signal('');
  readonly remember = signal(true);
  readonly loading = signal(false);

  // 手机登录
  readonly mobile = signal('');
  readonly smsCode = signal('');
  readonly smsSending = signal(false);
  readonly mobileCountdown = signal(0);

  // 忘记密码
  readonly resetMobile = signal('');
  readonly resetCode = signal('');
  readonly resetPassword = signal('');
  readonly resetConfirm = signal('');
  readonly resetCountdown = signal(0);

  // 注册
  readonly regUsername = signal('');
  readonly regNickname = signal('');
  readonly regPassword = signal('');
  readonly regConfirm = signal('');

  // 扫码登录
  readonly qrTicket = signal<{ qrcodeId: string; secret: string; qrContent: string; expiresIn: number } | null>(null);
  readonly qrStatus = signal<'active' | 'loading' | 'expired'>('loading');
  readonly qrError = signal('');

  // SSO 授权
  readonly ssoLoading = signal(false);
  readonly ssoSubmitting = signal(false);
  readonly ssoError = signal('');
  readonly ssoClient = signal<{ name: string; logo: string } | null>(null);
  readonly ssoScopes = signal<string[]>([]);
  readonly ssoSelected = signal<string[]>([]);

  readonly socialList: SocialItem[] = [
    { type: 30, label: '企业微信', short: '企', color: '#2aae67' },
    { type: 20, label: '钉钉', short: '钉', color: '#1677ff' },
    { type: 0, label: 'GitHub', short: 'GH', color: '#4b5563' },
    { type: 0, label: '支付宝', short: '支', color: '#1677ff' },
  ];

  private qrStopped = true;
  private qrTimer: ReturnType<typeof setTimeout> | null = null;
  private mobileTimer: ReturnType<typeof setInterval> | null = null;
  private resetTimer: ReturnType<typeof setInterval> | null = null;
  private ssoParams = { responseType: '', clientId: '', redirectUri: '', state: '' };
  private ssoRequestedScopes: string[] = [];

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopQrcode();
      this.stopCountdown('mobile');
      this.stopCountdown('reset');
    });
  }

  ngOnInit(): void {
    const url = this.router.url;
    const params = this.route.snapshot.queryParamMap;
    if (url.startsWith('/sso') || (params.has('client_id') && params.has('response_type'))) {
      this.mode.set('sso');
      void this.initSso();
    }
  }

  setMode(mode: LoginMode): void {
    if (mode === this.mode()) return;
    if (this.mode() === 'qrcode') this.stopQrcode();
    this.mode.set(mode);
    if (mode === 'qrcode') void this.startQrcode();
  }

  toggleDark(): void {
    this.theme.toggleDark();
  }

  fillDemo(): void {
    if (!this.tenantName().trim()) this.tenantName.set(environment.tenantName);
    this.username.set('admin');
    this.password.set('admin123');
  }

  async login(): Promise<void> {
    if (this.loading()) return;
    const tenantName = this.tenantName().trim();
    const username = this.username().trim();
    const password = this.password();
    if (!tenantName) {
      this.message.warning('请输入租户名称');
      return;
    }
    if (!username || !password) {
      this.message.warning('请输入账号和密码');
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.login(username, password, { tenantName });
      this.persistLogin(username, tenantName);
      this.message.success('登录成功');
      await this.finishNavigation();
    } catch (error) {
      this.message.error(normalizeError(error, '登录失败'));
    } finally {
      this.loading.set(false);
    }
  }

  async socialLogin(item: SocialItem): Promise<void> {
    if (item.type === 0) {
      this.message.error('此方式未配置');
      return;
    }
    if (this.loading()) return;
    const tenantName = this.tenantName().trim();
    if (!tenantName) {
      this.message.warning('请输入租户名称');
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.setTenantByName(tenantName);
      const raw = this.route.snapshot.queryParamMap.get('redirect');
      const redirect = resolveRedirect(raw);
      const query = new URLSearchParams({
        type: String(item.type),
        redirect,
      }).toString();
      const redirectUri = `${location.origin}/social-login?${encodeURIComponent(query)}`;
      const url = await this.auth.socialAuthRedirect(item.type, redirectUri);
      if (!url) throw new Error('获取授权地址失败');
      window.location.href = url;
    } catch (error) {
      this.loading.set(false);
      this.message.error(normalizeError(error, '社交登录失败'));
    }
  }

  async sendMobileCode(): Promise<void> {
    if (this.smsSending() || this.mobileCountdown() > 0) return;
    try {
      const tenantName = this.requireTenant();
      const mobile = this.validateMobile(this.mobile());
      this.smsSending.set(true);
      await this.auth.sendSmsCode(mobile, 21, tenantName);
      this.message.success('验证码已发送');
      this.startCountdown('mobile');
    } catch (error) {
      this.message.error(normalizeError(error, '发送验证码失败'));
    } finally {
      this.smsSending.set(false);
    }
  }

  async loginBySms(): Promise<void> {
    if (this.loading()) return;
    try {
      const tenantName = this.requireTenant();
      const mobile = this.validateMobile(this.mobile());
      const code = this.smsCode().trim();
      if (!code) throw new Error('请输入验证码');
      this.loading.set(true);
      await this.auth.smsLogin(mobile, code, tenantName);
      this.message.success('登录成功');
      await this.finishNavigation();
    } catch (error) {
      this.message.error(normalizeError(error, '登录失败'));
    } finally {
      this.loading.set(false);
    }
  }

  async sendResetCode(): Promise<void> {
    if (this.smsSending() || this.resetCountdown() > 0) return;
    try {
      const tenantName = this.requireTenant();
      const mobile = this.validateMobile(this.resetMobile());
      this.smsSending.set(true);
      await this.auth.sendSmsCode(mobile, 23, tenantName);
      this.message.success('验证码已发送');
      this.startCountdown('reset');
    } catch (error) {
      this.message.error(normalizeError(error, '发送验证码失败'));
    } finally {
      this.smsSending.set(false);
    }
  }

  async submitResetPassword(): Promise<void> {
    if (this.loading()) return;
    try {
      const tenantName = this.requireTenant();
      const mobile = this.validateMobile(this.resetMobile());
      const code = this.resetCode().trim();
      if (!code) throw new Error('请输入验证码');
      const password = this.resetPassword();
      if (password.length < 4 || password.length > 16) {
        throw new Error('密码长度为 4-16 位');
      }
      if (password !== this.resetConfirm()) throw new Error('两次输入的密码不一致');
      this.loading.set(true);
      await this.auth.resetPassword({ tenantName, mobile, code, password });
      this.message.success('密码重置成功，请使用新密码登录');
      this.mode.set('login');
    } catch (error) {
      this.message.error(normalizeError(error, '重置密码失败'));
    } finally {
      this.loading.set(false);
    }
  }

  async register(): Promise<void> {
    if (this.loading()) return;
    try {
      const tenantName = this.requireTenant();
      const username = this.regUsername().trim();
      const nickname = this.regNickname().trim();
      const password = this.regPassword();
      if (!/^[a-zA-Z0-9]{4,30}$/.test(username)) {
        throw new Error('账号为 4-30 位数字或字母');
      }
      if (!nickname) throw new Error('请输入昵称');
      if (nickname.length > 30) throw new Error('昵称长度不能超过 30 个字符');
      if (password.length < 4 || password.length > 16) {
        throw new Error('密码长度为 4-16 位');
      }
      if (password !== this.regConfirm()) throw new Error('两次输入的密码不一致');
      this.loading.set(true);
      await this.auth.register({
        tenantName,
        username,
        nickname,
        password,
        confirmPassword: this.regConfirm(),
      });
      this.message.success('注册成功');
      await this.finishNavigation();
    } catch (error) {
      this.message.error(normalizeError(error, '注册失败'));
    } finally {
      this.loading.set(false);
    }
  }

  async startQrcode(): Promise<void> {
    this.stopQrcode();
    this.qrStopped = false;
    this.qrTicket.set(null);
    this.qrError.set('');
    this.qrStatus.set('loading');
    try {
      const ticket = await this.auth.createQrcode(this.tenantName());
      if (this.qrStopped) return;
      this.qrTicket.set(ticket);
      this.qrStatus.set('active');
      this.qrTimer = setTimeout(() => void this.pollQrcode(ticket.qrcodeId, ticket.secret), 2000);
    } catch (error) {
      if (this.qrStopped) return;
      this.failQrcode(normalizeError(error, '二维码生成失败，请刷新后重试'));
    }
  }

  formatScope(scope: string): string {
    switch (scope) {
      case 'user.read':
        return '访问你的个人信息';
      case 'user.write':
        return '修改你的个人信息';
      default:
        return scope;
    }
  }

  toggleScope(scope: string, checked: boolean): void {
    this.ssoSelected.update((list) =>
      checked ? (list.includes(scope) ? list : [...list, scope]) : list.filter((item) => item !== scope),
    );
  }

  async authorizeSso(approved: boolean): Promise<void> {
    if (this.ssoSubmitting()) return;
    const checked = approved ? this.ssoSelected() : [];
    const unchecked = this.ssoRequestedScopes.filter((scope) => !checked.includes(scope));
    this.ssoSubmitting.set(true);
    try {
      const url = await this.auth.authorizeOAuth2({
        ...this.ssoParams,
        autoApprove: false,
        checkedScopes: checked,
        uncheckedScopes: unchecked,
      });
      if (!url) throw new Error('授权失败，未返回跳转地址');
      window.location.href = url;
    } catch (error) {
      this.message.error(normalizeError(error, '授权失败'));
    } finally {
      this.ssoSubmitting.set(false);
    }
  }

  private async initSso(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const clientId = params.get('client_id') ?? '';
    const responseType = params.get('response_type') ?? '';
    const redirectUri = params.get('redirect_uri') ?? '';
    const state = params.get('state') ?? '';
    if (!clientId || !responseType || !redirectUri) {
      this.ssoError.set('授权参数不完整，缺少 client_id、response_type 或 redirect_uri');
      return;
    }
    this.ssoParams = { responseType, clientId, redirectUri, state };
    const scopeParam = params.get('scope') ?? '';
    this.ssoRequestedScopes = scopeParam.split(' ').filter(Boolean);

    this.ssoLoading.set(true);
    try {
      if (this.ssoRequestedScopes.length > 0) {
        const url = await this.auth.authorizeOAuth2({
          ...this.ssoParams,
          autoApprove: true,
          checkedScopes: this.ssoRequestedScopes,
          uncheckedScopes: [],
        });
        if (url) {
          window.location.href = url;
          return;
        }
      }
      const info = await this.auth.getOAuth2AuthorizeInfo(clientId);
      this.ssoClient.set(info.client);
      const scopes = this.ssoRequestedScopes.length
        ? info.scopes.filter((scope) => this.ssoRequestedScopes.includes(scope.key))
        : info.scopes;
      if (!this.ssoRequestedScopes.length) {
        this.ssoRequestedScopes = scopes.map((scope) => scope.key);
      }
      this.ssoScopes.set(scopes.map((scope) => scope.key));
      this.ssoSelected.set(scopes.filter((scope) => scope.value).map((scope) => scope.key));
    } catch (error) {
      if (isUnauthorized(error)) {
        const redirect = this.router.url;
        this.message.warning('请先登录后再进行授权');
        await this.router.navigate(['/login'], { queryParams: { redirect } });
        return;
      }
      this.ssoError.set(normalizeError(error, '获取授权信息失败'));
    } finally {
      this.ssoLoading.set(false);
    }
  }

  private async pollQrcode(qrcodeId: string, secret: string): Promise<void> {
    if (this.qrStopped) return;
    try {
      const result = await this.auth.pollQrcode(qrcodeId, secret);
      if (this.qrStopped) return;
      if (result.status === 0) {
        this.qrTimer = setTimeout(() => void this.pollQrcode(qrcodeId, secret), 2000);
        return;
      }
      if (result.status === 1 && result.login) {
        this.stopQrcode();
        await this.auth.completeLogin(result.login);
        this.message.success('扫码登录成功');
        await this.finishNavigation();
        return;
      }
      this.failQrcode(
        this.qrTicket() ? '二维码已失效，请刷新后重新扫码' : '二维码生成失败，请刷新后重试',
      );
    } catch {
      if (!this.qrStopped) {
        this.failQrcode('二维码已失效，请刷新后重新扫码');
      }
    }
  }

  private failQrcode(message: string): void {
    this.stopQrcode();
    this.qrStatus.set('expired');
    this.qrError.set(message);
  }

  private stopQrcode(): void {
    this.qrStopped = true;
    if (this.qrTimer) {
      clearTimeout(this.qrTimer);
      this.qrTimer = null;
    }
  }

  private startCountdown(target: 'mobile' | 'reset'): void {
    this.stopCountdown(target);
    const countdown = target === 'mobile' ? this.mobileCountdown : this.resetCountdown;
    countdown.set(60);
    const timer = setInterval(() => {
      const next = countdown() - 1;
      countdown.set(next > 0 ? next : 0);
      if (next <= 0) this.stopCountdown(target);
    }, 1000);
    if (target === 'mobile') this.mobileTimer = timer;
    else this.resetTimer = timer;
  }

  private stopCountdown(target: 'mobile' | 'reset'): void {
    if (target === 'mobile') {
      if (this.mobileTimer) clearInterval(this.mobileTimer);
      this.mobileTimer = null;
    } else {
      if (this.resetTimer) clearInterval(this.resetTimer);
      this.resetTimer = null;
    }
  }

  private requireTenant(): string {
    const tenantName = this.tenantName().trim();
    if (!tenantName) throw new Error('请输入租户名称');
    return tenantName;
  }

  private validateMobile(value: string): string {
    const mobile = value.trim();
    if (!/^1[3-9]\d{9}$/.test(mobile)) throw new Error('请输入正确的 11 位手机号');
    return mobile;
  }

  private async finishNavigation(): Promise<void> {
    const target = resolveRedirect(this.route.snapshot.queryParamMap.get('redirect'));
    if (target.startsWith('/sso') || target.includes('sso')) {
      window.location.assign(target);
      return;
    }
    await this.router.navigateByUrl(target);
  }

  private persistLogin(username: string, tenantName: string): void {
    try {
      if (this.remember()) {
        localStorage.setItem(USERNAME_KEY, username);
        localStorage.setItem(TENANT_KEY, tenantName);
      } else {
        localStorage.removeItem(USERNAME_KEY);
        localStorage.removeItem(TENANT_KEY);
      }
    } catch {
      // 隐私模式下 localStorage 不可用时忽略
    }
  }
}
