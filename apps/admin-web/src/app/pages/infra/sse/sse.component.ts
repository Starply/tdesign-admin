import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TInput,
  TMessageService,
  TTag,
} from '@tdesign-ng/components';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth.service';
import { ApiResult } from '../../../core/models';

interface SseConfig {
  sseEnabled: boolean;
  ssePath?: string | null;
  sseHeartbeatInterval?: number | null;
  sseRetryInterval?: number | null;
  websocketEnabled?: boolean | null;
}

interface SseMessage {
  time: number;
  text: string;
}

@Component({
  selector: 'app-infra-sse',
  imports: [FormsModule, DatePipe, TButton, TInput, TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">SSE 推送</h2>
          <p class="page-subtitle">
            真实后端 /infra/sse 接口，读取 SSE 开关并演示 EventSource 连接。
          </p>
        </div>
        <t-button variant="outline" (click)="load()">重新读取配置</t-button>
      </div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-card__label">SSE 开关</div>
          <div class="stat-card__value">
            <t-tag [theme]="config()?.sseEnabled ? 'success' : 'warning'" variant="light">
              {{ config()?.sseEnabled ? '已开启' : '未开启' }}
            </t-tag>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">连接路径</div>
          <div class="stat-card__value">{{ config()?.ssePath || '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">心跳间隔</div>
          <div class="stat-card__value">{{ config()?.sseHeartbeatInterval ?? '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">重连间隔</div>
          <div class="stat-card__value">{{ config()?.sseRetryInterval ?? '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">WebSocket 开关</div>
          <div class="stat-card__value">
            <t-tag [theme]="config()?.websocketEnabled ? 'success' : 'default'" variant="light">
              {{ config()?.websocketEnabled ? '已开启' : '未开启' }}
            </t-tag>
          </div>
        </div>
      </div>

      @if (config() && !config()?.sseEnabled) {
        <div class="stat-card notice">
          后端 <code>yudao.sse.enable=false</code>，SSE 连接不可用。开启后可在这里点击「连接」
          建立 EventSource，并配合「发送演示消息」验证推送。
        </div>
      }

      <div class="stat-card">
        <div class="toolbar">
          <t-button
            theme="primary"
            [disabled]="!config()?.sseEnabled"
            (click)="connect()"
          >
            连接
          </t-button>
          <t-button variant="outline" [disabled]="state() !== 'connected'" (click)="disconnect()">
            断开
          </t-button>
          <t-tag [theme]="stateTheme()" variant="light">{{ stateLabel() }}</t-tag>
          <span class="spacer"></span>
          <t-button variant="text" (click)="messages.set([])">清空消息</t-button>
        </div>
      </div>

      <div class="stat-card">
        <h3 class="section-title">发送演示消息</h3>
        <div class="toolbar">
          <t-input
            style="width: 160px;"
            placeholder="接收用户编号"
            [ngModel]="toUserId()"
            (ngModelChange)="toUserId.set($event)"
          />
          <t-input
            style="width: 320px;"
            placeholder="消息内容"
            [ngModel]="demoText()"
            (ngModelChange)="demoText.set($event)"
          />
          <t-button theme="primary" (click)="sendDemo()">发送</t-button>
        </div>
        <p class="hint">
          接收用户编号默认是当前登录用户（{{ userId() ?? '-' }}），对应后端 SseSenderApi。
        </p>
      </div>

      <div class="stat-card">
        <h3 class="section-title">收到的消息（{{ messages().length }}）</h3>
        @if (messages().length) {
          @for (message of messages(); track $index) {
            <div class="message">
              <span class="message__time">{{ message.time | date: 'HH:mm:ss' }}</span>
              <span class="message__text">{{ message.text }}</span>
            </div>
          }
        } @else {
          <p class="hint">暂无消息</p>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .notice {
        color: var(--app-text-secondary);
        font-size: 13px;
        line-height: 1.8;
      }

      .section-title {
        margin: 0 0 12px;
        font-size: 14px;
      }

      .hint {
        margin: 8px 0 0;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }

      .message {
        display: flex;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid #f0f0f0;
        font-size: 13px;
      }

      .message__time {
        color: var(--app-text-placeholder);
      }

      .message__text {
        word-break: break-all;
      }

      code {
        padding: 2px 6px;
        border-radius: 4px;
        background: var(--app-bg);
      }
    `,
  ],
})
export class InfraSseComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly message = inject(TMessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly config = signal<SseConfig | null>(null);
  readonly state = signal<'idle' | 'connecting' | 'connected' | 'closed'>('idle');
  readonly messages = signal<SseMessage[]>([]);
  readonly userId = signal<number | null>(null);
  readonly toUserId = signal('');
  readonly demoText = signal('');

  private source: EventSource | null = null;

  ngOnInit(): void {
    this.userId.set(this.auth.user()?.id ?? null);
    this.toUserId.set(String(this.auth.user()?.id ?? ''));
    this.destroyRef.onDestroy(() => this.disconnect());
    void this.load();
  }

  async load(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<SseConfig>>('/admin-api/infra/sse/get-config'),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.config.set(result.data);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '读取 SSE 配置失败');
    }
  }

  connect(): void {
    const config = this.config();
    if (!config?.sseEnabled || !config.ssePath) return;
    this.disconnect();
    const token = this.auth.accessToken();
    const url = `${environment.backendBase}${config.ssePath}/connect?token=${encodeURIComponent(token ?? '')}`;
    this.state.set('connecting');
    const source = new EventSource(url);
    this.source = source;
    source.onopen = () => {
      this.state.set('connected');
      this.push('已建立 SSE 连接');
    };
    source.onmessage = (event) => this.push(event.data);
    source.onerror = () => {
      this.state.set('closed');
      this.push('连接异常或已断开');
    };
  }

  disconnect(): void {
    if (this.source) {
      this.source.close();
      this.source = null;
      if (this.state() !== 'idle') this.state.set('closed');
    }
  }

  async sendDemo(): Promise<void> {
    const userId = Number(this.toUserId());
    if (!Number.isFinite(userId) || userId <= 0) {
      this.message.warning('接收用户编号不正确');
      return;
    }
    if (!this.demoText().trim()) {
      this.message.warning('消息内容不能为空');
      return;
    }
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<string>>('/admin-api/infra/sse/send-demo', {
          toUserId: userId,
          text: this.demoText().trim(),
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '发送失败');
      this.message.success('演示消息已发送');
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '发送演示消息失败');
    }
  }

  stateLabel(): string {
    switch (this.state()) {
      case 'connecting':
        return '连接中';
      case 'connected':
        return '已连接';
      case 'closed':
        return '已断开';
      default:
        return '未连接';
    }
  }

  stateTheme(): 'success' | 'warning' | 'default' {
    if (this.state() === 'connected') return 'success';
    if (this.state() === 'connecting') return 'warning';
    return 'default';
  }

  private push(text: string): void {
    this.messages.update((current) => [{ time: Date.now(), text }, ...current].slice(0, 100));
  }
}
