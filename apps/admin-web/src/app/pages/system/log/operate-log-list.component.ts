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
} from '@tdesign-ng/components';
import type { TableColumn, TablePageChangeEvent } from '@tdesign-ng/components';

import { ApiResult, OperateLogRow, PageResult } from '../../../core/models';

@Component({
  selector: 'app-operate-log-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">操作日志</h2>
          <p class="page-subtitle">
            真实后端 /system/operate-log 接口，记录后台增删改操作的请求信息。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="操作模块"
            [ngModel]="queryType()"
            (ngModelChange)="queryType.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 240px;"
            placeholder="操作内容"
            [ngModel]="queryAction()"
            (ngModelChange)="queryAction.set($event)"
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
      header="操作日志详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>操作人</span><b>{{ log.userName || '-' }}</b></div>
          <div class="detail__row"><span>操作模块</span><b>{{ log.type || '-' }}</b></div>
          <div class="detail__row"><span>操作名</span><b>{{ log.subType || '-' }}</b></div>
          <div class="detail__row"><span>操作内容</span><b>{{ log.action || '-' }}</b></div>
          <div class="detail__row"><span>业务编号</span><b>{{ log.bizId ?? '-' }}</b></div>
          <div class="detail__row"><span>请求方法</span><b>{{ log.requestMethod || '-' }}</b></div>
          <div class="detail__row"><span>请求地址</span><b>{{ log.requestUrl || '-' }}</b></div>
          <div class="detail__row"><span>操作 IP</span><b>{{ log.userIp || '-' }}</b></div>
          <div class="detail__row"><span>User-Agent</span><b>{{ log.userAgent || '-' }}</b></div>
          <div class="detail__row"><span>链路 Trace</span><b>{{ log.traceId || '-' }}</b></div>
          <div class="detail__row">
            <span>操作时间</span><b>{{ log.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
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
export class OperateLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<OperateLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryType = signal('');
  readonly queryAction = signal('');

  readonly selected = signal<OperateLogRow | null>(null);
  readonly detailVisible = signal(false);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'userName', title: '操作人', width: 120 },
    { colKey: 'type', title: '操作模块', width: 140 },
    { colKey: 'subType', title: '操作名', width: 140 },
    { colKey: 'requestMethod', title: '请求方法', width: 100 },
    { colKey: 'requestUrl', title: '请求地址', width: 240, ellipsis: true },
    { colKey: 'action', title: '操作内容', width: 220, ellipsis: true },
    { colKey: 'userIp', title: '操作 IP', width: 130 },
    { colKey: 'createTime', title: '操作时间', width: 170 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<OperateLogRow>>>(
          '/admin-api/system/operate-log/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              type: this.queryType().trim(),
              action: this.queryAction().trim(),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载操作日志失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryType.set('');
    this.queryAction.set('');
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  showDetail(row: OperateLogRow): void {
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
