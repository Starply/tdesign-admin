import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TInput,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { ReadOnlyPage } from '../../../core/crud-page';
import { LoginLogRow } from '../../../core/models';

@Component({
  selector: 'app-login-log-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TTag, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">登录日志</h2>
          <p class="page-subtitle">
            真实后端 /system/login-log 接口，记录账号登录成功与失败的来源信息。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="用户名"
            [ngModel]="queryUsername()"
            (ngModelChange)="queryUsername.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="登录 IP"
            [ngModel]="queryIp()"
            (ngModelChange)="queryIp.set($event)"
            (enter)="search()"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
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
          <ng-template tTableCell="result" let-row>
            <t-tag [theme]="row.result === 0 ? 'success' : 'danger'" variant="light">
              {{ row.result === 0 ? '成功' : '失败' }}
            </t-tag>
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
      header="登录日志详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>用户名</span><b>{{ log.username || '-' }}</b></div>
          <div class="detail__row">
            <span>登录结果</span>
            <b>{{ log.result === 0 ? '成功' : '失败' }}</b>
          </div>
          <div class="detail__row"><span>登录 IP</span><b>{{ log.userIp || '-' }}</b></div>
          <div class="detail__row"><span>User-Agent</span><b>{{ log.userAgent || '-' }}</b></div>
          <div class="detail__row"><span>链路 Trace</span><b>{{ log.traceId || '-' }}</b></div>
          <div class="detail__row">
            <span>登录时间</span><b>{{ log.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
          </div>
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
export class LoginLogListComponent extends ReadOnlyPage<LoginLogRow> {
  protected readonly pageUrl = '/admin-api/system/login-log/page';
  protected readonly entityName = '登录日志';

  readonly queryUsername = signal('');
  readonly queryIp = signal('');

  readonly selected = signal<LoginLogRow | null>(null);
  readonly detailVisible = signal(false);

  readonly columns: TableColumn[] = [
    { colKey: 'username', title: '用户名', width: 140 },
    { colKey: 'result', title: '登录结果', width: 100 },
    { colKey: 'userIp', title: '登录 IP', width: 140 },
    { colKey: 'userAgent', title: 'User-Agent', width: 320, ellipsis: true },
    { colKey: 'createTime', title: '登录时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  protected override queryParams() {
    return {
      username: this.queryUsername().trim(),
      userIp: this.queryIp().trim(),
    };
  }

  protected override resetQuery(): void {
    this.queryUsername.set('');
    this.queryIp.set('');
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/system/login-log/export-excel', '登录日志.xlsx');
  }

  showDetail(row: LoginLogRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
  }
}
