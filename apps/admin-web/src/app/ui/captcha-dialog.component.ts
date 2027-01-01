import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { TDialog } from '@tdesign-ng/components';

import { I18nService } from '../core/i18n.service';
import { SliderCaptchaComponent } from './slider-captcha.component';

/**
 * 滑块验证码弹窗：登录、注册、重置密码发送短信前按需弹出。
 * 校验通过后输出 `captchaVerification`，取消/关闭只关闭弹窗，不触发业务请求。
 */
@Component({
  selector: 'app-captcha-dialog',
  imports: [TDialog, SliderCaptchaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <t-dialog
      [visible]="visible()"
      [header]="i18n.t('login.captchaTitle')"
      [confirmBtn]="null"
      [cancelBtn]="i18n.t('common.cancel')"
      [destroyOnClose]="true"
      width="360px"
      (visibleChange)="visibleChange.emit($event)"
      (cancel)="cancelled.emit()"
      (close)="cancelled.emit()"
    >
      <div class="captcha-dialog">
        <p class="captcha-dialog__tip">{{ i18n.t('login.captchaTip') }}</p>
        @if (visible()) {
          <app-slider-captcha (verifiedChange)="verified.emit($event)" />
        }
      </div>
    </t-dialog>
  `,
  styles: [
    `
      .captcha-dialog {
        display: flex;
        flex-direction: column;
        gap: 10px;
        align-items: center;
      }

      .captcha-dialog__tip {
        width: 100%;
        margin: 0;
        color: var(--app-text-secondary);
        font-size: 13px;
      }
    `,
  ],
})
export class CaptchaDialogComponent {
  readonly i18n = inject(I18nService);
  readonly visible = input(false);
  readonly visibleChange = output<boolean>();
  readonly verified = output<string>();
  readonly cancelled = output<void>();
}
