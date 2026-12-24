import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TInput,
  TMessageService,
  TTag,
} from '@tdesign-ng/components';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth.service';

interface WsMessage {
  time: number;
  text: string;
  direction: 'in' | 'system';
}

@Component({
  selector: 'app-infra-websocket',
  imports: [FormsModule, DatePipe, TButton, TInput, TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">WebSocket 推送</h2>
          <p class="page-subtitle">
            连接后端 /infra/ws（token 鉴权），实时展示服务端下发的消息。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-button theme="primary" (click)="connect()">连接</t-button>
          <t-button variant="outline" (click)="disconnect()">断开</t-button>
          <t-tag [theme]="stateTheme()" variant="light">{{ stateLabel() }}</t-tag>
          <span class="spacer"></span>
          <t-button variant="text" (click)="messages.set([])">清空消息</t-button>
        </div>
        <p class="hint">连接地址：{{ wsUrlText() }}</p>
      </div>

      <div class="stat-card">
        <h3 class="section-title">消息日志（{{ messages().length }}）</h3>
        @if (messages().length) {
          @for (message of messages(); track $index) {
            <div class="message" [class.message--system]="message.direction === 'system'">
              <span class="message__time">{{ message.time | date: 'HH:mm:ss' }}</span>
              <span class="message__text">{{ message.text }}</span>
            </div>
          }
        } @else {
          <p class="hint">暂无消息，点击「连接」后等待服务端推送。</p>
        }
      </div>

      <div class="stat-card">
        <h3 class="section-title">发送测试消息</h3>
        <div class="toolbar">
          <t-input
            style="width: 420px;"
            placeholder="发送给服务端的文本（心跳由服务端处理）"
            [ngModel]="draft()"
            (ngModelChange)="draft.set($event)"
          />
          <t-button theme="primary" (click)="send()">发送</t-button>
        </div>
        <p class="hint">该通道主要用于接收服务端推送，主动发送仅用于连通性验证。</p>
      </div>
    </div>
  `,
  styles: [
    `
      .hint {
        margin: 8px 0 0;
        color: var(--app-text-placeholder);
        font-size: 12px;
        word-break: break-all;
      }

      .section-title {
        margin: 0 0 12px;
        font-size: 14px;
      }

      .message {
        display: flex;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid #f0f0f0;
        font-size: 13px;
      }

      .message--system {
        color: var(--app-text-placeholder);
      }

      .message__time {
        color: var(--app-text-placeholder);
      }

      .message__text {
        word-break: break-all;
      }
    `,
  ],
})
export class InfraWebSocketComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly message = inject(TMessageService);
  private readonly destroyRef = inject(DestroyRef);

  readonly state = signal<'idle' | 'connecting' | 'connected' | 'closed'>('idle');
  readonly messages = signal<WsMessage[]>([]);
  readonly draft = signal('');
  readonly wsUrlText = signal('');

  private socket: WebSocket | null = null;

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.disconnect());
    this.wsUrlText.set(this.buildUrl().replace(/token=[^&]+/, 'token=***'));
  }

  connect(): void {
    this.disconnect();
    const url = this.buildUrl();
    this.state.set('connecting');
    const socket = new WebSocket(url);
    this.socket = socket;
    socket.onopen = () => {
      this.state.set('connected');
      this.push('WebSocket 已连接', 'system');
    };
    socket.onmessage = (event) => this.push(String(event.data), 'in');
    socket.onerror = () => {
      this.state.set('closed');
      this.push('WebSocket 连接异常', 'system');
    };
    socket.onclose = (event) => {
      this.state.set('closed');
      this.push(`WebSocket 已断开（code=${event.code}）`, 'system');
    };
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
      if (this.state() === 'connected' || this.state() === 'connecting') {
        this.state.set('closed');
      }
    }
  }

  send(): void {
    const text = this.draft().trim();
    if (!text) {
      this.message.warning('发送内容不能为空');
      return;
    }
    if (!this.socket || this.state() !== 'connected') {
      this.message.warning('请先建立 WebSocket 连接');
      return;
    }
    this.socket.send(text);
    this.push(`[已发送] ${text}`, 'system');
    this.draft.set('');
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

  private buildUrl(): string {
    const base = environment.backendBase.replace(/^http/, 'ws');
    const token = encodeURIComponent(this.auth.accessToken() ?? '');
    return `${base}/infra/ws?token=${token}`;
  }

  private push(text: string, direction: 'in' | 'system'): void {
    this.messages.update((current) => [{ time: Date.now(), text, direction }, ...current].slice(0, 200));
  }
}
