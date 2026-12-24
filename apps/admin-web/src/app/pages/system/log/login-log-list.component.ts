import {
  ChangeDetectionStrategy,
  Component,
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
  TDialog,
  TInput,
  TMessageService,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn, TablePageChangeEvent } from '@tdesign-ng/components';

import { ApiResult, LoginLogRow, PageResult } from '../../../core/models';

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
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          maxHeight="calc(100vh - 400px)"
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
        border-bottom: 1px solid #f0f0f0;
        font-size: 13px;
      }

      .detail__row span {
        width: 96px;
        flex: none;
        color: #888;
      }

      .detail__row b {
        font-weight: 400;
        word-break: break-all;
      }
    `,
  ],
})
export class LoginLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<LoginLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryUsername = signal('');
  readonly queryIp = signal('');

  readonly selected = signal<LoginLogRow | null>(null);
  readonly detailVisible = signal(false);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'username', title: '用户名', width: 140 },
    { colKey: 'result', title: '登录结果', width: 100 },
    { colKey: 'userIp', title: '登录 IP', width: 140 },
    { colKey: 'userAgent', title: 'User-Agent', width: 320, ellipsis: true },
    { colKey: 'createTime', title: '登录时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<LoginLogRow>>>(
          '/admin-api/system/login-log/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              username: this.queryUsername().trim(),
              userIp: this.queryIp().trim(),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载登录日志失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryUsername.set('');
    this.queryIp.set('');
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  showDetail(row: LoginLogRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
  }

  private syncPagination(): void {
    this.pagination.set({
      current: this.pageNo(),
      pageSize: this.pageSize(),
      total: this.total(),
      showJumper: true,
    });
  }
}
