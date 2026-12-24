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

import { ApiResult, MailLogRow, PageResult } from '../../../core/models';

@Component({
  selector: 'app-mail-log-list',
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
          <h2 class="page-title">邮件记录</h2>
          <p class="page-subtitle">
            真实后端 /system/mail-log 接口，查看邮件发送记录与投递状态。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="收件邮箱"
            [ngModel]="queryToMail()"
            (ngModelChange)="queryToMail.set($event)"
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
      header="邮件记录详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as log) {
        <div class="detail">
          <div class="detail__row"><span>收件人</span><b>{{ log.toMails || '-' }}</b></div>
          <div class="detail__row"><span>抄送</span><b>{{ log.ccMails || '-' }}</b></div>
          <div class="detail__row"><span>密送</span><b>{{ log.bccMails || '-' }}</b></div>
          <div class="detail__row"><span>邮件标题</span><b>{{ log.subject || '-' }}</b></div>
          <div class="detail__row"><span>模板编码</span><b>{{ log.templateCode || '-' }}</b></div>
          <div class="detail__row"><span>发送状态</span><b>{{ statusLabel(log.sendStatus) }}</b></div>
          <div class="detail__row"><span>发送时间</span><b>{{ formatTime(log.sendTime) }}</b></div>
          <div class="detail__row"><span>消息编号</span><b>{{ log.sendMessageId || '-' }}</b></div>
          <div class="detail__row"><span>邮件内容</span><b>{{ log.content || '-' }}</b></div>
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
export class MailLogListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<MailLogRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryToMail = signal('');
  readonly queryTemplateCode = signal('');
  readonly querySendStatus = signal<number | null>(null);

  readonly selected = signal<MailLogRow | null>(null);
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
    { colKey: 'toMails', title: '收件人', width: 240, ellipsis: true },
    { colKey: 'subject', title: '邮件标题', width: 240, ellipsis: true },
    { colKey: 'templateCode', title: '模板编码', width: 160 },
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
        this.http.get<ApiResult<PageResult<MailLogRow>>>('/admin-api/system/mail-log/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            toMail: this.queryToMail().trim(),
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
      this.message.error(error instanceof Error ? error.message : '加载邮件记录失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryToMail.set('');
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

  formatTime(time?: number): string {
    return time ? new Date(time).toLocaleString('zh-CN', { hour12: false }) : '-';
  }

  showDetail(row: MailLogRow): void {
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
