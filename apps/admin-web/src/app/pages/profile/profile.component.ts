import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  TAvatar,
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TMessageService,
  TRadioGroup,
  TTabPanel,
  TTabs,
  TTag,
  TUpload,
} from '@tdesign-ng/components';
import type { RadioValue, TabValue, UploadFile } from '@tdesign-ng/components';

import { AuthService } from '../../core/auth.service';
import { ApiResult } from '../../core/models';

interface ProfileInfo {
  id: number;
  username: string;
  nickname: string;
  email?: string;
  mobile?: string;
  sex?: number;
  avatar?: string;
  dept?: { id: number; name: string };
  roles?: Array<{ id: number; name: string }>;
  posts?: Array<{ id: number; name: string }>;
  loginIp?: string;
  loginDate?: number;
  createTime?: number;
}

interface BasicForm {
  nickname: string;
  mobile: string;
  email: string;
  sex: number;
}

interface SocialPlatform {
  title: string;
  type: number;
  short: string;
  color: string;
  openid?: string;
  nickname?: string;
}

const SOCIAL_PLATFORMS: SocialPlatform[] = [
  { title: '钉钉', type: 20, short: '钉', color: '#1677ff' },
  { title: '企业微信', type: 30, short: '企', color: '#07c160' },
];

@Component({
  selector: 'app-profile',
  imports: [
    FormsModule,
    DatePipe,
    TAvatar,
    TButton,
    TDialog,
    TForm,
    TFormItem,
    TInput,
    TRadioGroup,
    TTabPanel,
    TTabs,
    TTag,
    TUpload,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">个人中心</h2>
          <p class="page-subtitle">维护个人资料、登录密码与第三方账号绑定。</p>
        </div>
      </div>

      <div class="profile">
        <div class="stat-card profile-user">
          <div class="profile-user__avatar">
            <t-avatar
              shape="circle"
              size="96px"
              [image]="profile()?.avatar || ''"
              [content]="avatarText()"
              [hideOnLoadFailed]="true"
            />
            <t-button
              size="small"
              variant="outline"
              (click)="openAvatarDialog()"
            >
              更换头像
            </t-button>
          </div>
          <div class="profile-user__name">{{ profile()?.nickname || '-' }}</div>
          <div class="profile-user__row">
            <span>用户名称</span>
            <b>{{ profile()?.username || '-' }}</b>
          </div>
          <div class="profile-user__row">
            <span>手机号码</span>
            <b>{{ profile()?.mobile || '-' }}</b>
          </div>
          <div class="profile-user__row">
            <span>用户邮箱</span>
            <b>{{ profile()?.email || '-' }}</b>
          </div>
          <div class="profile-user__row">
            <span>所属部门</span>
            <b>{{ profile()?.dept?.name || '-' }}</b>
          </div>
          <div class="profile-user__row">
            <span>所属岗位</span>
            <b>{{ namesText(profile()?.posts) }}</b>
          </div>
          <div class="profile-user__row">
            <span>所属角色</span>
            <b class="profile-user__tags">
              @for (role of profile()?.roles ?? []; track role.id) {
                <t-tag variant="light" theme="primary">{{ role.name }}</t-tag>
              } @empty {
                -
              }
            </b>
          </div>
          <div class="profile-user__row">
            <span>创建日期</span>
            <b>{{ profile()?.createTime | date: 'yyyy-MM-dd' }}</b>
          </div>
        </div>

        <div class="stat-card profile-main">
          <t-tabs [value]="activeTab()" (change)="onTabChange($event)">
            <t-tab-panel value="basic" label="基本资料">
              <t-form class="profile-form" [labelWidth]="100">
                <t-form-item label="用户昵称">
                  <t-input
                    placeholder="请输入用户昵称"
                    [ngModel]="basicForm().nickname"
                    (ngModelChange)="patchBasic('nickname', $event)"
                  />
                </t-form-item>
                <t-form-item label="手机号码">
                  <t-input
                    placeholder="请输入手机号码"
                    [ngModel]="basicForm().mobile"
                    (ngModelChange)="patchBasic('mobile', $event)"
                  />
                </t-form-item>
                <t-form-item label="用户邮箱">
                  <t-input
                    placeholder="请输入用户邮箱"
                    [ngModel]="basicForm().email"
                    (ngModelChange)="patchBasic('email', $event)"
                  />
                </t-form-item>
                <t-form-item label="性别">
                  <t-radio-group
                    [options]="sexOptions"
                    [value]="basicForm().sex"
                    (valueChange)="onSexChange($event)"
                  />
                </t-form-item>
                <div class="profile-form__actions">
                  <t-button theme="primary" [loading]="savingBasic()" (click)="saveBasic()">
                    保存
                  </t-button>
                  <t-button variant="outline" (click)="resetBasic()">重置</t-button>
                </div>
              </t-form>
            </t-tab-panel>

            <t-tab-panel value="password" label="修改密码">
              <t-form class="profile-form" [labelWidth]="100">
                <t-form-item label="旧密码">
                  <t-input
                    type="password"
                    placeholder="请输入旧密码"
                    [ngModel]="oldPassword()"
                    (ngModelChange)="oldPassword.set($event)"
                  />
                </t-form-item>
                <t-form-item label="新密码">
                  <t-input
                    type="password"
                    placeholder="请输入新密码（4-16 位）"
                    [ngModel]="newPassword()"
                    (ngModelChange)="newPassword.set($event)"
                  />
                </t-form-item>
                <t-form-item label="确认密码">
                  <t-input
                    type="password"
                    placeholder="请再次输入新密码"
                    [ngModel]="confirmPassword()"
                    (ngModelChange)="confirmPassword.set($event)"
                  />
                </t-form-item>
                <div class="profile-form__actions">
                  <t-button theme="primary" [loading]="savingPassword()" (click)="savePassword()">
                    保存
                  </t-button>
                  <t-button variant="outline" (click)="resetPasswordForm()">重置</t-button>
                </div>
              </t-form>
            </t-tab-panel>

            <t-tab-panel value="social" label="社交信息">
              <div class="social-list">
                @for (item of socials(); track item.type) {
                  <div class="social-item">
                    <div class="social-item__info">
                      <span class="social-item__icon" [style.background]="item.color">
                        {{ item.short }}
                      </span>
                      <div>
                        <div class="social-item__title">{{ item.title }}</div>
                        <div class="social-item__status">
                          {{ item.openid ? '已绑定' : '未绑定' }}
                        </div>
                      </div>
                    </div>
                    @if (item.openid) {
                      <t-button variant="text" theme="danger" (click)="unbindSocial(item)">
                        解绑
                      </t-button>
                    } @else {
                      <t-button variant="text" theme="primary" (click)="bindSocial(item)">
                        绑定
                      </t-button>
                    }
                  </div>
                }
              </div>
            </t-tab-panel>
          </t-tabs>
        </div>
      </div>
    </div>

    <t-dialog
      [visible]="avatarVisible()"
      header="更换头像"
      [confirmBtn]="'上传并保存'"
      [confirmLoading]="avatarUploading()"
      (visibleChange)="avatarVisible.set($event)"
      (confirm)="saveAvatar()"
    >
      <div class="avatar-dialog">
        <t-avatar
          shape="circle"
          size="96px"
          [image]="profile()?.avatar || ''"
          [content]="avatarText()"
          [hideOnLoadFailed]="true"
        />
        <t-upload
          accept="image/*"
          [max]="1"
          [autoUpload]="false"
          [files]="avatarFiles()"
          (filesChange)="avatarFiles.set($event)"
        />
        <p class="page-subtitle">支持 jpg、png 等图片格式，选择后点击「上传并保存」。</p>
      </div>
    </t-dialog>
  `,
  styles: [
    `
      .profile {
        display: flex;
        align-items: flex-start;
        gap: var(--app-gap);
      }

      .profile-user {
        width: 320px;
        flex: none;
        text-align: center;
      }

      .profile-user__avatar {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
      }

      .profile-user__name {
        margin: 12px 0;
        font-size: 18px;
        font-weight: 600;
      }

      .profile-user__row {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 8px 0;
        border-bottom: 1px solid var(--app-card-border);
        font-size: 13px;
        text-align: left;
      }

      .profile-user__row:last-child {
        border-bottom: 0;
      }

      .profile-user__row span {
        width: 70px;
        flex: none;
        color: var(--app-text-secondary);
      }

      .profile-user__row b {
        min-width: 0;
        flex: 1;
        font-weight: 400;
        word-break: break-all;
      }

      .profile-user__tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .profile-main {
        min-width: 0;
        flex: 1;
      }

      .profile-form {
        max-width: 560px;
        padding-top: 8px;
      }

      .profile-form__actions {
        display: flex;
        gap: 12px;
        padding-left: 100px;
      }

      .social-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding-top: 8px;
      }

      .social-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        max-width: 560px;
        padding: 14px 16px;
        border: 1px solid var(--app-card-border);
        border-radius: 8px;
      }

      .social-item__info {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .social-item__icon {
        display: inline-grid;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        color: #fff;
        font-weight: 600;
        place-items: center;
      }

      .social-item__title {
        font-size: 14px;
        font-weight: 600;
      }

      .social-item__status {
        margin-top: 2px;
        color: var(--app-text-secondary);
        font-size: 12px;
      }

      .avatar-dialog {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
      }

      @media (max-width: 992px) {
        .profile {
          flex-direction: column;
        }

        .profile-user {
          width: 100%;
        }
      }
    `,
  ],
})
export class ProfileComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly message = inject(TMessageService);

  readonly profile = signal<ProfileInfo | null>(null);
  readonly activeTab = signal('basic');
  readonly basicForm = signal<BasicForm>({
    nickname: '',
    mobile: '',
    email: '',
    sex: 0,
  });
  readonly basicSnapshot = signal<BasicForm>({
    nickname: '',
    mobile: '',
    email: '',
    sex: 0,
  });
  readonly savingBasic = signal(false);

  readonly oldPassword = signal('');
  readonly newPassword = signal('');
  readonly confirmPassword = signal('');
  readonly savingPassword = signal(false);

  readonly socials = signal<SocialPlatform[]>(SOCIAL_PLATFORMS.map((item) => ({ ...item })));

  readonly avatarVisible = signal(false);
  readonly avatarUploading = signal(false);
  readonly avatarFiles = signal<UploadFile[]>([]);

  readonly sexOptions = [
    { label: '男', value: 1 },
    { label: '女', value: 2 },
    { label: '保密', value: 0 },
  ];

  readonly avatarText = (): string => this.profile()?.nickname?.slice(0, 1) ?? 'U';

  ngOnInit(): void {
    void this.loadProfile();
    void this.loadSocials();
    void this.handleSocialCallback();
  }

  onTabChange(value: TabValue): void {
    this.activeTab.set(String(value));
  }

  namesText(list?: Array<{ name: string }>): string {
    return list?.length ? list.map((item) => item.name).join('、') : '-';
  }

  patchBasic<K extends keyof BasicForm>(key: K, value: BasicForm[K]): void {
    this.basicForm.update((form) => ({ ...form, [key]: value }));
  }

  onSexChange(value: RadioValue): void {
    this.patchBasic('sex', Number(value));
  }

  resetBasic(): void {
    this.basicForm.set({ ...this.basicSnapshot() });
  }

  resetPasswordForm(): void {
    this.oldPassword.set('');
    this.newPassword.set('');
    this.confirmPassword.set('');
  }

  async saveBasic(): Promise<void> {
    const form = this.basicForm();
    if (!form.nickname.trim()) {
      this.toast('用户昵称不能为空');
      return;
    }
    this.savingBasic.set(true);
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/user/profile/update', {
          nickname: form.nickname.trim(),
          mobile: form.mobile.trim(),
          email: form.email.trim(),
          sex: form.sex,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.auth.updateUser({ nickname: form.nickname.trim() });
      this.toast('基本资料修改成功', 'success');
      await this.loadProfile();
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '保存失败', 'error');
    } finally {
      this.savingBasic.set(false);
    }
  }

  async savePassword(): Promise<void> {
    const oldPassword = this.oldPassword();
    const newPassword = this.newPassword();
    const confirmPassword = this.confirmPassword();
    if (!oldPassword || !newPassword) {
      this.toast('旧密码和新密码不能为空');
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 16) {
      this.toast('新密码长度需为 4-16 位');
      return;
    }
    if (newPassword === oldPassword) {
      this.toast('新密码不能与旧密码相同');
      return;
    }
    if (newPassword !== confirmPassword) {
      this.toast('两次输入的密码不一致');
      return;
    }
    this.savingPassword.set(true);
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/user/profile/update-password', {
          oldPassword,
          newPassword,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '修改密码失败');
      this.toast('密码修改成功', 'success');
      this.resetPasswordForm();
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '修改密码失败', 'error');
    } finally {
      this.savingPassword.set(false);
    }
  }

  openAvatarDialog(): void {
    this.avatarFiles.set([]);
    this.avatarVisible.set(true);
  }

  async saveAvatar(): Promise<void> {
    const file = this.avatarFiles()[0]?.raw;
    if (!file) {
      this.toast('请先选择头像图片');
      return;
    }
    this.avatarUploading.set(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const uploadResult = await firstValueFrom(
        this.http.post<ApiResult<string>>('/admin-api/infra/file/upload', body),
      );
      if (uploadResult.code !== 0 || !uploadResult.data) {
        throw new Error(uploadResult.msg ?? '头像上传失败');
      }
      const avatar = uploadResult.data;
      const current = this.profile();
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/user/profile/update', {
          nickname: current?.nickname,
          mobile: current?.mobile,
          email: current?.email,
          sex: current?.sex,
          avatar,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '头像保存失败');
      this.auth.updateUser({ avatar });
      this.toast('头像修改成功', 'success');
      this.avatarVisible.set(false);
      await this.loadProfile();
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '头像修改失败', 'error');
    } finally {
      this.avatarUploading.set(false);
    }
  }

  bindSocial(item: SocialPlatform): void {
    void this.redirectSocialBind(item);
  }

  async unbindSocial(item: SocialPlatform): Promise<void> {
    if (!item.openid) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/social-user/unbind', {
          body: { type: item.type, openid: item.openid },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '解绑失败');
      this.toast('解绑成功', 'success');
      await this.loadSocials();
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '解绑失败', 'error');
    }
  }

  private async redirectSocialBind(item: SocialPlatform): Promise<void> {
    try {
      const redirectUri = `${window.location.origin}/user/profile?type=${item.type}`;
      const result = await firstValueFrom(
        this.http.get<ApiResult<string>>('/admin-api/system/auth/social-auth-redirect', {
          params: { type: item.type, redirectUri },
        }),
      );
      if (result.code !== 0 || !result.data) {
        throw new Error(result.msg ?? '获取授权地址失败');
      }
      window.location.href = result.data;
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '获取授权地址失败', 'error');
    }
  }

  /** 第三方授权回调回到个人中心后，用 code 完成绑定并清理地址栏参数。 */
  private async handleSocialCallback(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    const code = params.get('code');
    const type = Number(params.get('type'));
    if (!code || !type) return;
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<boolean>>('/admin-api/system/social-user/bind', {
          type,
          code,
          state: params.get('state') ?? '',
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '绑定失败');
      this.toast('绑定成功', 'success');
      this.activeTab.set('social');
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '绑定失败', 'error');
    } finally {
      await this.router.navigate([], {
        relativeTo: this.route,
        queryParams: {},
        replaceUrl: true,
      });
      await this.loadSocials();
    }
  }

  private async loadProfile(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<ProfileInfo>>('/admin-api/system/user/profile/get'),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '加载个人资料失败');
      this.profile.set(result.data);
      const snapshot: BasicForm = {
        nickname: result.data.nickname ?? '',
        mobile: result.data.mobile ?? '',
        email: result.data.email ?? '',
        sex: result.data.sex ?? 0,
      };
      this.basicSnapshot.set(snapshot);
      this.basicForm.set({ ...snapshot });
    } catch (error) {
      this.toast(error instanceof Error ? error.message : '加载个人资料失败', 'error');
    }
  }

  private async loadSocials(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<Array<{ type: number; openid: string; nickname?: string }>>>(
          '/admin-api/system/social-user/get-bind-list',
        ),
      );
      if (result.code !== 0) return;
      const bound = new Map((result.data ?? []).map((item) => [item.type, item]));
      this.socials.set(
        SOCIAL_PLATFORMS.map((platform) => {
          const matched = bound.get(platform.type);
          return {
            ...platform,
            openid: matched?.openid,
            nickname: matched?.nickname,
          };
        }),
      );
    } catch {
      // 第三方绑定信息加载失败不影响个人中心其它功能
    }
  }

  private toast(text: string, type: 'success' | 'error' = 'error'): void {
    if (type === 'success') this.message.success(text);
    else this.message.error(text);
  }
}
