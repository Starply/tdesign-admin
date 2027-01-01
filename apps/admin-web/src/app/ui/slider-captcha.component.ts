import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { ApiResult } from '../core/models';

/** 后端下发的滑块验证码 */
interface CaptchaChallenge {
  captchaType: string;
  token: string;
  secretKey: string;
  originalImageBase64: string;
  jigsawImageBase64: string;
}

/** 后端背景图尺寸，与 captcha.service.ts 中的常量保持一致 */
const IMAGE_WIDTH = 310;
const IMAGE_HEIGHT = 155;
/** 滑块宽度 */
const PIECE_WIDTH = 48;
/** 滑块拖动手柄宽度 */
const THUMB_WIDTH = 42;

/**
 * 滑块验证码组件，对应芋道登录页的 AJ-Captcha 滑块。
 * 流程：拉取挑战 → 拖动滑块 → 调用 check 校验 → 输出 `captchaVerification`（base64(token---pointJson)）。
 */
@Component({
  selector: 'app-slider-captcha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="slider-captcha">
      <div class="slider-captcha__image" [style.width.px]="imageWidth" [style.height.px]="imageHeight">
        @if (originalImage()) {
          <img
            class="slider-captcha__background"
            [src]="originalImage()"
            alt="滑块验证码"
            draggable="false"
          />
          <img
            class="slider-captcha__piece"
            [src]="jigsawImage()"
            [style.left.px]="pieceLeft()"
            alt=""
            draggable="false"
          />
        } @else {
          <div class="slider-captcha__placeholder">
            {{ loading() ? '验证码加载中…' : '验证码加载失败，点击重试' }}
          </div>
        }
        @if (!loading() && !originalImage()) {
          <button type="button" class="slider-captcha__retry" (click)="refresh()">重新加载</button>
        }
      </div>

      <div
        #track
        class="slider-captcha__track"
        [class.slider-captcha__track--done]="verified()"
        [class.slider-captcha__track--error]="failed()"
      >
        <div class="slider-captcha__fill" [style.width.px]="pieceLeft() + PIECE_WIDTH"></div>
        <div
          class="slider-captcha__thumb"
          [style.transform]="'translateX(' + thumbLeft() + 'px)'"
          (pointerdown)="startDrag($event)"
        >
          {{ verified() ? '✓' : '→' }}
        </div>
        <span class="slider-captcha__hint">{{ hint() }}</span>
      </div>
    </div>
  `,
  styles: [
    `
      .slider-captcha {
        width: 310px;
        max-width: 100%;
      }

      .slider-captcha__image {
        position: relative;
        overflow: hidden;
        border-radius: 6px;
        background: var(--app-bg);
      }

      .slider-captcha__background {
        display: block;
        width: 310px;
        height: 155px;
        user-select: none;
      }

      .slider-captcha__piece {
        position: absolute;
        top: 0;
        width: 48px;
        height: 155px;
        pointer-events: none;
        user-select: none;
      }

      .slider-captcha__placeholder {
        display: flex;
        height: 155px;
        align-items: center;
        justify-content: center;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }

      .slider-captcha__retry {
        position: absolute;
        top: 50%;
        left: 50%;
        padding: 4px 12px;
        border: 1px solid var(--app-card-border);
        border-radius: 4px;
        background: var(--app-card-bg);
        color: var(--app-text-secondary);
        font-size: 12px;
        cursor: pointer;
        transform: translate(-50%, -50%);
      }

      .slider-captcha__track {
        position: relative;
        height: 42px;
        margin-top: 10px;
        overflow: hidden;
        border: 1px solid var(--app-card-border);
        border-radius: 6px;
        background: var(--app-bg);
        touch-action: none;
      }

      .slider-captcha__track--done {
        border-color: var(--td-success-color, #2ba471);
      }

      .slider-captcha__track--error {
        border-color: var(--td-error-color, #d54941);
      }

      .slider-captcha__fill {
        height: 100%;
        background: color-mix(in srgb, var(--app-brand) 18%, transparent);
      }

      .slider-captcha__thumb {
        position: absolute;
        top: 0;
        left: 0;
        display: flex;
        width: 42px;
        height: 40px;
        align-items: center;
        justify-content: center;
        border-radius: 5px;
        background: var(--app-card-bg);
        box-shadow: 0 1px 4px rgb(0 0 0 / 12%);
        color: var(--app-brand);
        font-size: 16px;
        cursor: grab;
        user-select: none;
      }

      .slider-captcha__track--done .slider-captcha__thumb {
        color: #2ba471;
        cursor: default;
      }

      .slider-captcha__hint {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--app-text-placeholder);
        font-size: 12px;
        pointer-events: none;
      }
    `,
  ],
})
export class SliderCaptchaComponent implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly track = viewChild<ElementRef<HTMLElement>>('track');

  /** 校验通过后输出 captchaVerification */
  readonly verifiedChange = output<string>();

  readonly imageWidth = IMAGE_WIDTH;
  readonly imageHeight = IMAGE_HEIGHT;
  readonly PIECE_WIDTH = PIECE_WIDTH;

  readonly originalImage = signal('');
  readonly jigsawImage = signal('');
  readonly loading = signal(false);
  readonly verified = signal(false);
  readonly failed = signal(false);
  readonly dragging = signal(false);
  /** 滑块左边界（等于用户滑动的横向距离） */
  readonly pieceLeft = signal(0);
  readonly thumbLeft = signal(0);

  private token = '';
  private dragStartX = 0;
  private dragStartLeft = 0;
  private moveHandler: ((event: PointerEvent) => void) | null = null;
  private upHandler: ((event: PointerEvent) => void) | null = null;

  constructor() {
    void this.refresh();
  }

  /** 提示文案 */
  hint(): string {
    if (this.verified()) return '验证通过';
    if (this.failed()) return '验证失败，请重试';
    if (this.loading()) return '验证码加载中…';
    return '拖动滑块完成拼图';
  }

  /** 重新拉取验证码 */
  async refresh(): Promise<void> {
    this.loading.set(true);
    this.verified.set(false);
    this.failed.set(false);
    this.pieceLeft.set(0);
    this.thumbLeft.set(0);
    this.originalImage.set('');
    this.jigsawImage.set('');
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<CaptchaChallenge>>('/admin-api/system/captcha/get', {
          params: { type: 'blockPuzzle' },
        }),
      );
      if (result.code !== 0 || !result.data) {
        throw new Error(result.msg || '验证码加载失败');
      }
      this.token = result.data.token;
      this.originalImage.set(`data:image/svg+xml;base64,${result.data.originalImageBase64}`);
      this.jigsawImage.set(`data:image/svg+xml;base64,${result.data.jigsawImageBase64}`);
    } catch {
      this.token = '';
      this.originalImage.set('');
      this.jigsawImage.set('');
    } finally {
      this.loading.set(false);
    }
  }

  /** 开始拖动滑块 */
  startDrag(event: PointerEvent): void {
    if (this.loading() || this.verified() || !this.originalImage()) {
      return;
    }
    event.preventDefault();
    const trackWidth = this.track()?.nativeElement.clientWidth ?? IMAGE_WIDTH;
    const maxLeft = Math.max(trackWidth - THUMB_WIDTH, 0);
    this.dragging.set(true);
    this.failed.set(false);
    this.dragStartX = event.clientX;
    this.dragStartLeft = this.thumbLeft();

    this.moveHandler = (moveEvent: PointerEvent) => {
      const next = Math.min(
        Math.max(this.dragStartLeft + (moveEvent.clientX - this.dragStartX), 0),
        maxLeft,
      );
      this.thumbLeft.set(next);
      // 背景图宽度与轨道宽度一致时，滑块位移即缺口横坐标
      this.pieceLeft.set((next / (maxLeft || 1)) * (IMAGE_WIDTH - PIECE_WIDTH));
    };
    this.upHandler = () => void this.finishDrag();
    window.addEventListener('pointermove', this.moveHandler);
    window.addEventListener('pointerup', this.upHandler);
  }

  /** 结束拖动并校验 */
  private async finishDrag(): Promise<void> {
    this.removeDragListeners();
    if (!this.dragging()) return;
    this.dragging.set(false);
    const x = Math.round(this.pieceLeft());
    const pointJson = JSON.stringify({ x, y: 5 });
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<boolean>>('/admin-api/system/captcha/check', {
          captchaType: 'blockPuzzle',
          token: this.token,
          pointJson,
        }),
      );
      if (result.code !== 0) {
        throw new Error(result.msg || '验证失败');
      }
      if (!result.data) {
        throw new Error('验证失败');
      }
      this.verified.set(true);
      this.failed.set(false);
      this.verifiedChange.emit(this.encodeVerification(pointJson));
    } catch {
      this.failed.set(true);
      this.resetPosition();
      // 校验失败后刷新挑战，避免重复使用同一个缺口
      await this.refresh();
      this.failed.set(true);
    }
  }

  private resetPosition(): void {
    this.pieceLeft.set(0);
    this.thumbLeft.set(0);
  }

  private encodeVerification(pointJson: string): string {
    return btoa(`${this.token}---${pointJson}`);
  }

  private removeDragListeners(): void {
    if (this.moveHandler) {
      window.removeEventListener('pointermove', this.moveHandler);
      this.moveHandler = null;
    }
    if (this.upHandler) {
      window.removeEventListener('pointerup', this.upHandler);
      this.upHandler = null;
    }
  }

  ngOnDestroy(): void {
    this.removeDragListeners();
  }
}
