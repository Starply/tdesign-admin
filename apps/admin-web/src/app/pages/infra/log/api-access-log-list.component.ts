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

import { ApiAccessLogRow, ApiResult, PageResult } from '../../../core/models';

@Component({
  selector: 'app-infra-api-access-log-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TTag, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">访问日志</h2>
          <p class="page-subtitle">
            真实后端 /infra/api-access-log 接口，记录每次 API 请求的入参与耗时。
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
          <ng-template tTableCell="resultCode" let-row>
            <t-tag [theme]="row.resultCode === 0 ? 'success' : 'danger'" variant="light">
              {{ row.resultCode === 0 ? '成功' : '失败' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="duration" let-row>
            {{ row.duration == null ? '-' : row.duration + ' ms' }}
          </ng-template>
          <ng-template tTableCell="beginTime" let-row>
            {{ (row.beginTime || row.createTime) | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="showDetail(row)">详情</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="detailVisible()"
      header="访问日志详情"
      [footer]="false"
      [width]="760"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>应用名</span><b>{{ log.applicationName || '-' }}</b></div>
          <div class="detail__row"><span>用户编号</span><b>{{ log.userId ?? '-' }}</b></div>
          <div class="detail__row"><span>请求方法</span><b>{{ log.requestMethod || '-' }}</b></div>
          <div class="detail__row"><span>请求地址</span><b>{{ log.requestUrl || '-' }}</b></div>
          <div class="detail__row"><span>操作模块</span><b>{{ log.operateModule || '-' }}</b></div>
          <div class="detail__row"><span>操作名</span><b>{{ log.operateName || '-' }}</b></div>
          <div class="detail__row"><span>用户 IP</span><b>{{ log.userIp || '-' }}</b></div>
          <div class="detail__row"><span>User-Agent</span><b>{{ log.userAgent || '-' }}</b></div>
          <div class="detail__row">
            <span>开始时间</span><b>{{ log.beginTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
          </div>
          <div class="detail__row">
            <span>结束时间</span><b>{{ log.endTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
          </div>
          <div class="detail__row">
            <span>耗时</span><b>{{ log.duration == null ? '-' : log.duration + ' ms' }}</b>
          </div>
          <div class="detail__row">
            <span>结果</span>
            <b>{{ log.resultCode }} {{ log.resultMsg || '' }}</b>
          </div>
          <div class="detail__row detail__row--block">
            <span>请求参数</span>
            <pre class="detail__pre">{{ log.requestParams || '-' }}</pre>
          </div>
          <div class="detail__row detail__row--block">
            <span>响应结果</span>
            <pre class="detail__pre">{{ log.responseBody || '-' }}</pre>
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
        max-height: 260px;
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
export class InfraApiAccessLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<ApiAccessLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryApplicationName = signal('');
  readonly queryRequestUrl = signal('');

  readonly selected = signal<ApiAccessLogRow | null>(null);
  readonly detailVisible = signal(false);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'id', title: '编号', width: 190, ellipsis: true },
    { colKey: 'requestMethod', title: '请求方法', width: 100 },
    { colKey: 'requestUrl', title: '请求地址', width: 320, ellipsis: true },
    { colKey: 'operateModule', title: '操作模块', width: 160, ellipsis: true },
    { colKey: 'userIp', title: '用户 IP', width: 130 },
    { colKey: 'duration', title: '耗时', width: 100 },
    { colKey: 'resultCode', title: '结果', width: 90 },
    { colKey: 'beginTime', title: '请求时间', width: 170 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<ApiAccessLogRow>>>('/admin-api/infra/api-access-log/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            applicationName: this.queryApplicationName().trim(),
            requestUrl: this.queryRequestUrl().trim(),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载访问日志失败');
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
    this.pageNo.set(1);
    void this.load();
  }

  showDetail(row: ApiAccessLogRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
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
