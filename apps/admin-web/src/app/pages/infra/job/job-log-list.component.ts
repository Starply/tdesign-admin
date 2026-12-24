import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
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

import { ApiResult, JobLogRow, PageResult } from '../../../core/models';

@Component({
  selector: 'app-infra-job-log-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">任务日志</h2>
          <p class="page-subtitle">
            真实后端 /infra/job-log 接口，查看定时任务的每次执行结果。
          </p>
        </div>
        <t-button variant="outline" (click)="back()">返回定时任务</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="任务编号"
            [ngModel]="queryJobId()"
            (ngModelChange)="queryJobId.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 220px;"
            placeholder="处理器名字"
            [ngModel]="queryHandlerName()"
            (ngModelChange)="queryHandlerName.set($event)"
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
          <ng-template tTableCell="beginTime" let-row>
            {{ row.beginTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="duration" let-row>
            {{ row.duration == null ? '-' : row.duration + ' ms' }}
          </ng-template>
          <ng-template tTableCell="result" let-row>
            <span class="result">{{ row.result || '-' }}</span>
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="showDetail(row)">详情</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="detailVisible()"
      header="执行日志详情"
      [footer]="false"
      [width]="760"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>任务编号</span><b>{{ log.jobId }}</b></div>
          <div class="detail__row"><span>处理器</span><b>{{ log.handlerName || '-' }}</b></div>
          <div class="detail__row"><span>处理器参数</span><b>{{ log.handlerParam || '-' }}</b></div>
          <div class="detail__row"><span>CRON 表达式</span><b>{{ log.cronExpression || '-' }}</b></div>
          <div class="detail__row"><span>执行序号</span><b>{{ log.executeIndex ?? '-' }}</b></div>
          <div class="detail__row">
            <span>开始时间</span><b>{{ log.beginTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
          </div>
          <div class="detail__row">
            <span>结束时间</span><b>{{ log.endTime | date: 'yyyy-MM-dd HH:mm:ss' }}</b>
          </div>
          <div class="detail__row">
            <span>耗时</span><b>{{ log.duration == null ? '-' : log.duration + ' ms' }}</b>
          </div>
          <div class="detail__row detail__row--block">
            <span>执行结果</span>
            <pre class="detail__pre">{{ log.result || '-' }}</pre>
          </div>
        </div>
      }
    </t-dialog>
  `,
  styles: [
    `
      .result {
        display: inline-block;
        max-width: 360px;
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
        max-height: 320px;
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
export class InfraJobLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly message = inject(TMessageService);

  readonly rows = signal<JobLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryJobId = signal('');
  readonly queryHandlerName = signal('');

  readonly selected = signal<JobLogRow | null>(null);
  readonly detailVisible = signal(false);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'jobId', title: '任务编号', width: 120 },
    { colKey: 'handlerName', title: '处理器', width: 200, ellipsis: true },
    { colKey: 'handlerParam', title: '参数', width: 140, ellipsis: true },
    { colKey: 'cronExpression', title: 'CRON 表达式', width: 150 },
    { colKey: 'executeIndex', title: '执行序号', width: 100 },
    { colKey: 'beginTime', title: '开始时间', width: 170 },
    { colKey: 'duration', title: '耗时', width: 100 },
    { colKey: 'result', title: '执行结果', width: 380 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    const jobId = this.route.snapshot.queryParamMap.get('jobId');
    const handlerName = this.route.snapshot.queryParamMap.get('handlerName');
    if (jobId) this.queryJobId.set(jobId);
    if (handlerName) this.queryHandlerName.set(handlerName);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<JobLogRow>>>('/admin-api/infra/job-log/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            jobId: this.queryJobId().trim(),
            handlerName: this.queryHandlerName().trim(),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载任务日志失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryJobId.set('');
    this.queryHandlerName.set('');
    this.pageNo.set(1);
    void this.load();
  }

  showDetail(row: JobLogRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
  }

  back(): void {
    void this.router.navigate(['/infra/job']);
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
