import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TInput,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { ReadOnlyPage } from '../../../core/crud-page';
import { OAuth2TokenRow } from '../../../core/models';

@Component({
  selector: 'app-oauth2-token-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">令牌管理</h2>
          <p class="page-subtitle">
            真实后端 /system/oauth2-token 接口，查看当前有效的访问令牌与刷新令牌。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="用户编号"
            [ngModel]="queryUserId()"
            (ngModelChange)="queryUserId.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="客户端编号"
            [ngModel]="queryClientId()"
            (ngModelChange)="queryClientId.set($event)"
            (enter)="search()"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          [height]="tableHeight"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="accessToken" let-row>
            {{ shortToken(row.accessToken) }}
          </ng-template>
          <ng-template tTableCell="expiresTime" let-row>
            {{ row.expiresTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="showDetail(row)">详情</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="detailVisible()"
      header="令牌详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as token) {
        <div class="detail">
          <div class="detail__row"><span>用户编号</span><b>{{ token.userId ?? '-' }}</b></div>
          <div class="detail__row"><span>用户类型</span><b>{{ token.userType ?? '-' }}</b></div>
          <div class="detail__row"><span>客户端编号</span><b>{{ token.clientId || '-' }}</b></div>
          <div class="detail__row"><span>访问令牌</span><b>{{ token.accessToken }}</b></div>
          <div class="detail__row"><span>刷新令牌</span><b>{{ token.refreshToken || '-' }}</b></div>
          <div class="detail__row"><span>过期时间</span><b>{{ formatTime(token.expiresTime) }}</b></div>
          <div class="detail__row"><span>创建时间</span><b>{{ formatTime(token.createTime) }}</b></div>
        </div>
      }
    </t-dialog>
  `,
  styles: [
    `
      .detail__row {
        display: flex;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid var(--app-card-border);
        font-size: 13px;
      }

      .detail__row span {
        width: 96px;
        flex: none;
        color: var(--app-text-secondary);
      }

      .detail__row b {
        font-weight: 400;
        word-break: break-all;
      }
    `,
  ],
})
export class OAuth2TokenListComponent extends ReadOnlyPage<OAuth2TokenRow> {
  protected readonly pageUrl = '/admin-api/system/oauth2-token/page';
  protected readonly entityName = '令牌';

  readonly queryUserId = signal('');
  readonly queryClientId = signal('');

  readonly selected = signal<OAuth2TokenRow | null>(null);
  readonly detailVisible = signal(false);

  readonly columns: TableColumn[] = [
    { colKey: 'userId', title: '用户编号', width: 110 },
    { colKey: 'userType', title: '用户类型', width: 100 },
    { colKey: 'clientId', title: '客户端编号', width: 200 },
    { colKey: 'accessToken', title: '访问令牌', width: 280, ellipsis: true },
    { colKey: 'expiresTime', title: '过期时间', width: 180 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  protected override queryParams() {
    return {
      userId: this.queryUserId().trim(),
      clientId: this.queryClientId().trim(),
    };
  }

  protected override resetQuery(): void {
    this.queryUserId.set('');
    this.queryClientId.set('');
  }

  shortToken(token?: string): string {
    if (!token) return '-';
    return token.length > 16 ? `${token.slice(0, 16)}...` : token;
  }

  formatTime(time?: number): string {
    return time ? new Date(time).toLocaleString('zh-CN', { hour12: false }) : '-';
  }

  showDetail(row: OAuth2TokenRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
  }
}
