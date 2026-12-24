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

import { ApiResult, PageResult, SmsLogRow } from '../../../core/models';

@Component({
  selector: 'app-sms-log-list',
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
          <h2 class="page-title">短信日志</h2>
          <p class="page-subtitle">
            真实后端 /system/sms-log 接口，查看短信发送记录与服务商返回结果。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="手机号"
            [ngModel]="queryMobile()"
            (ngModelChange)="queryMobile.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="模板编码"
            [ngModel]="queryTemplateCode()"
            (ngModelChange)="queryTemplateCode.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 140px;"
            placeholder="发送状态"
            clearable
            [options]="statusOptions"
            [value]="querySendStatus()"
            (valueChange)="onStatusChange($event)"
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
          <ng-template tTableCell="sendStatus" let-row>
            <t-tag [theme]="statusTheme(row.sendStatus)" variant="light">
              {{ statusLabel(row.sendStatus) }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="sendTime" let-row>
            {{ row.sendTime | date: 'yyyy-MM-dd HH:mm:ss' }}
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
      header="短信日志详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>手机号</span><b>{{ log.mobile || '-' }}</b></div>
          <div class="detail__row"><span>发送状态</span><b>{{ statusLabel(log.sendStatus) }}</b></div>
          <div class="detail__row"><span>渠道编码</span><b>{{ log.channelCode || '-' }}</b></div>
          <div class="detail__row"><span>模板编码</span><b>{{ log.templateCode || '-' }}</b></div>
          <div class="detail__row"><span>API 模板</span><b>{{ log.apiTemplateId || '-' }}</b></div>
          <div class="detail__row"><span>模板内容</span><b>{{ log.templateContent || '-' }}</b></div>
          <div class="detail__row"><span>模板参数</span><b>{{ paramsText(log) }}</b></div>
          <div class="detail__row"><span>发送时间</span><b>{{ formatTime(log.sendTime) }}</b></div>
          <div class="detail__row"><span>API 错误码</span><b>{{ log.apiSendCode || '-' }}</b></div>
          <div class="detail__row"><span>API 结果</span><b>{{ log.apiSendMsg || '-' }}</b></div>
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
export class SmsLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<SmsLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryMobile = signal('');
  readonly queryTemplateCode = signal('');
  readonly querySendStatus = signal<number | null>(null);

  readonly selected = signal<SmsLogRow | null>(null);
  readonly detailVisible = signal(false);

  readonly statusOptions = [
    { label: '等待发送', value: 0 },
    { label: '发送成功', value: 1 },
    { label: '发送失败', value: 2 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'mobile', title: '手机号', width: 140 },
    { colKey: 'templateCode', title: '模板编码', width: 200 },
    { colKey: 'channelCode', title: '渠道编码', width: 160 },
    { colKey: 'sendStatus', title: '发送状态', width: 110 },
    { colKey: 'sendTime', title: '发送时间', width: 180 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<SmsLogRow>>>('/admin-api/system/sms-log/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            mobile: this.queryMobile().trim(),
            templateCode: this.queryTemplateCode().trim(),
            ...(this.querySendStatus() == null
              ? {}
              : { sendStatus: this.querySendStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载短信日志失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryMobile.set('');
    this.queryTemplateCode.set('');
    this.querySendStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.querySendStatus.set(single == null || single === '' ? null : Number(single));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  statusLabel(status?: number): string {
    return this.statusOptions.find((item) => item.value === status)?.label ?? '-';
  }

  statusTheme(status?: number): 'success' | 'danger' | 'default' {
    if (status === 1) return 'success';
    if (status === 2) return 'danger';
    return 'default';
  }

  paramsText(log: SmsLogRow): string {
    return log.templateParams ? JSON.stringify(log.templateParams) : '-';
  }

  formatTime(time?: number): string {
    return time ? new Date(time).toLocaleString('zh-CN', { hour12: false }) : '-';
  }

  showDetail(row: SmsLogRow): void {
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
