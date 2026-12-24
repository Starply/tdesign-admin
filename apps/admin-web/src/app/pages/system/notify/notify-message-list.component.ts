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

import { ApiResult, NotifyMessageRow, PageResult } from '../../../core/models';

@Component({
  selector: 'app-notify-message-list',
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
          <h2 class="page-title">消息记录</h2>
          <p class="page-subtitle">
            真实后端 /system/notify-message 接口，查看站内信发送与已读记录。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 160px;"
            placeholder="用户编号"
            [ngModel]="queryUserId()"
            (ngModelChange)="queryUserId.set($event)"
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
            style="width: 130px;"
            placeholder="阅读状态"
            clearable
            [options]="readOptions"
            [value]="queryReadStatus()"
            (valueChange)="onReadChange($event)"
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
          <ng-template tTableCell="readStatus" let-row>
            <t-tag [theme]="row.readStatus ? 'success' : 'warning'" variant="light">
              {{ row.readStatus ? '已读' : '未读' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="readTime" let-row>
            {{ row.readTime | date: 'yyyy-MM-dd HH:mm:ss' }}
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
      header="站内信详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as message) {
        <div class="detail">
          <div class="detail__row"><span>用户编号</span><b>{{ message.userId }}</b></div>
          <div class="detail__row"><span>发送人</span><b>{{ message.templateNickname || '-' }}</b></div>
          <div class="detail__row"><span>模板编码</span><b>{{ message.templateCode || '-' }}</b></div>
          <div class="detail__row"><span>模板类型</span><b>{{ typeLabel(message.templateType) }}</b></div>
          <div class="detail__row"><span>消息内容</span><b>{{ message.templateContent || '-' }}</b></div>
          <div class="detail__row"><span>模板参数</span><b>{{ paramsText(message) }}</b></div>
          <div class="detail__row"><span>阅读状态</span><b>{{ message.readStatus ? '已读' : '未读' }}</b></div>
          <div class="detail__row"><span>阅读时间</span><b>{{ formatTime(message.readTime) }}</b></div>
          <div class="detail__row"><span>发送时间</span><b>{{ formatTime(message.createTime) }}</b></div>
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
export class NotifyMessageListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<NotifyMessageRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryUserId = signal('');
  readonly queryTemplateCode = signal('');
  readonly queryReadStatus = signal<boolean | null>(null);

  readonly selected = signal<NotifyMessageRow | null>(null);
  readonly detailVisible = signal(false);

  readonly readOptions = [
    { label: '已读', value: true },
    { label: '未读', value: false },
  ];

  readonly typeOptions = [
    { label: '通知', value: 1 },
    { label: '公告', value: 2 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'userId', title: '用户编号', width: 110 },
    { colKey: 'templateNickname', title: '发送人', width: 160 },
    { colKey: 'templateCode', title: '模板编码', width: 200 },
    { colKey: 'templateContent', title: '消息内容', width: 320, ellipsis: true },
    { colKey: 'readStatus', title: '阅读状态', width: 110 },
    { colKey: 'readTime', title: '阅读时间', width: 180 },
    { colKey: 'createTime', title: '发送时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<NotifyMessageRow>>>(
          '/admin-api/system/notify-message/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              userId: this.queryUserId().trim(),
              templateCode: this.queryTemplateCode().trim(),
              ...(this.queryReadStatus() == null
                ? {}
                : { readStatus: this.queryReadStatus()! }),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载消息记录失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryUserId.set('');
    this.queryTemplateCode.set('');
    this.queryReadStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onReadChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryReadStatus.set(single == null || single === '' ? null : Boolean(single));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  typeLabel(type?: number): string {
    return this.typeOptions.find((item) => item.value === type)?.label ?? '-';
  }

  paramsText(message: NotifyMessageRow): string {
    return message.templateParams ? JSON.stringify(message.templateParams) : '-';
  }

  formatTime(time?: number): string {
    return time ? new Date(time).toLocaleString('zh-CN', { hour12: false }) : '-';
  }

  showDetail(row: NotifyMessageRow): void {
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
