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
  TSelect,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiErrorLogRow, ApiResult, PageResult } from '../../../core/models';

const PROCESS_STATUS_OPTIONS = [
  { label: '未处理', value: 0 },
  { label: '已处理', value: 1 },
  { label: '已忽略', value: 2 },
];

@Component({
  selector: 'app-infra-api-error-log-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TInput,
    TSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">错误日志</h2>
          <p class="page-subtitle">
            真实后端 /infra/api-error-log 接口，记录后端异常堆栈并支持标记处理状态。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="应用名"
            [ngModel]="queryApplicationName()"
            (ngModelChange)="queryApplicationName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 260px;"
            placeholder="请求地址"
            [ngModel]="queryRequestUrl()"
            (ngModelChange)="queryRequestUrl.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 140px;"
            placeholder="处理状态"
            clearable
            [options]="processStatusOptions"
            [value]="queryProcessStatus()"
            (valueChange)="onQueryProcessStatusChange($event)"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="exceptionName" let-row>
            <span class="ellipsis" [title]="row.exceptionName">{{ shortName(row.exceptionName) }}</span>
          </ng-template>
          <ng-template tTableCell="exceptionTime" let-row>
            {{ row.exceptionTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="processStatus" let-row>
            <t-tag [theme]="processTheme(row.processStatus)" variant="light">
              {{ processLabel(row.processStatus) }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="showDetail(row)">详情</t-button>
            @if (row.processStatus === 0) {
              <t-button variant="text" theme="primary" (click)="askProcess(row)">标记已处理</t-button>
            }
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="detailVisible()"
      header="错误日志详情"
      [footer]="false"
      [width]="820"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>应用名</span><b>{{ log.applicationName || '-' }}</b></div>
          <div class="detail__row"><span>用户编号</span><b>{{ log.userId ?? '-' }}</b></div>
          <div class="detail__row"><span>请求方法</span><b>{{ log.requestMethod || '-' }}</b></div>
          <div class="detail__row"><span>请求地址</span><b>{{ log.requestUrl || '-' }}</b></div>
          <div class="detail__row"><span>用户 IP</span><b>{{ log.userIp || '-' }}</b></div>
          <div class="detail__row"><span>User-Agent</span><b>{{ log.userAgent || '-' }}</b></div>
          <div class="detail__row">
            <span>异常时间</span><b>{{ log.exceptionTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
          </div>
          <div class="detail__row detail__row--block">
            <span>异常类</span>
            <pre class="detail__pre">{{ log.exceptionName || '-' }}</pre>
          </div>
          <div class="detail__row detail__row--block">
            <span>异常信息</span>
            <pre class="detail__pre">{{ log.exceptionMessage || '-' }}</pre>
          </div>
          <div class="detail__row detail__row--block">
            <span>根因信息</span>
            <pre class="detail__pre">{{ log.exceptionRootCauseMessage || '-' }}</pre>
          </div>
          <div class="detail__row detail__row--block">
            <span>请求参数</span>
            <pre class="detail__pre">{{ log.requestParams || '-' }}</pre>
          </div>
          <div class="detail__row detail__row--block">
            <span>异常堆栈</span>
            <pre class="detail__pre">{{ log.exceptionStackTrace || '-' }}</pre>
          </div>
        </div>
      }
    </t-dialog>

    <t-dialog
      [visible]="processVisible()"
      header="标记已处理"
      [confirmBtn]="'确定'"
      (visibleChange)="processVisible.set($event)"
      (confirm)="confirmProcess()"
    >
      确认将这条错误日志标记为「已处理」吗？
    </t-dialog>
  `,
  styles: [
    `
      .ellipsis {
        display: inline-block;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        vertical-align: middle;
        white-space: nowrap;
      }

      .detail__row {
        display: flex;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid #f0f0f0;
        font-size: 13px;
      }

      .detail__row span {
        width: 104px;
        flex: none;
        color: #888;
      }

      .detail__row b {
        font-weight: 400;
        word-break: break-all;
      }

      .detail__row--block {
        flex-direction: column;
      }

      .detail__pre {
        max-height: 240px;
        margin: 0;
        padding: 12px;
        overflow: auto;
        border-radius: 6px;
        background: var(--app-bg);
        font-size: 12px;
        white-space: pre-wrap;
        word-break: break-all;
      }
    `,
  ],
})
export class InfraApiErrorLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<ApiErrorLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryApplicationName = signal('');
  readonly queryRequestUrl = signal('');
  readonly queryProcessStatus = signal<number | null>(null);

  readonly selected = signal<ApiErrorLogRow | null>(null);
  readonly detailVisible = signal(false);
  readonly processVisible = signal(false);
  readonly pendingRow = signal<ApiErrorLogRow | null>(null);

  readonly processStatusOptions = PROCESS_STATUS_OPTIONS;

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'id', title: '编号', width: 190, ellipsis: true },
    { colKey: 'requestMethod', title: '请求方法', width: 100 },
    { colKey: 'requestUrl', title: '请求地址', width: 300, ellipsis: true },
    { colKey: 'exceptionName', title: '异常类', width: 260, ellipsis: true },
    { colKey: 'userIp', title: '用户 IP', width: 130 },
    { colKey: 'exceptionTime', title: '异常时间', width: 170 },
    { colKey: 'processStatus', title: '处理状态', width: 110 },
    { colKey: 'op', title: '操作', width: 180, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<ApiErrorLogRow>>>('/admin-api/infra/api-error-log/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            applicationName: this.queryApplicationName().trim(),
            requestUrl: this.queryRequestUrl().trim(),
            ...(this.queryProcessStatus() == null
              ? {}
              : { processStatus: this.queryProcessStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载错误日志失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryApplicationName.set('');
    this.queryRequestUrl.set('');
    this.queryProcessStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onQueryProcessStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryProcessStatus.set(single == null || single === '' ? null : Number(single));
  }

  shortName(name?: string): string {
    if (!name) return '-';
    const index = name.lastIndexOf('.');
    return index >= 0 ? name.slice(index + 1) : name;
  }

  processLabel(status?: number): string {
    return PROCESS_STATUS_OPTIONS.find((item) => item.value === status)?.label ?? '未处理';
  }

  processTheme(status?: number): 'warning' | 'success' | 'default' {
    if (status === 1) return 'success';
    if (status === 2) return 'default';
    return 'warning';
  }

  showDetail(row: ApiErrorLogRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
  }

  askProcess(row: ApiErrorLogRow): void {
    this.pendingRow.set(row);
    this.processVisible.set(true);
  }

  async confirmProcess(): Promise<void> {
    const row = this.pendingRow();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/infra/api-error-log/update-status', null, {
          params: { id: row.id, processStatus: 1 },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '标记失败');
      this.message.success('已标记为已处理');
      this.processVisible.set(false);
      this.pendingRow.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '标记错误日志失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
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
