import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TInput,
  TSelect,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { ReadOnlyPage } from '../../../core/crud-page';
import { MailLogRow } from '../../../core/models';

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
            (valueChange)="querySendStatus.set(asNumber($event))"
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
export class MailLogListComponent extends ReadOnlyPage<MailLogRow> {
  protected readonly pageUrl = '/admin-api/system/mail-log/page';
  protected readonly entityName = '邮件记录';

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

  readonly columns: TableColumn[] = [
    { colKey: 'toMails', title: '收件人', width: 240, ellipsis: true },
    { colKey: 'subject', title: '邮件标题', width: 240, ellipsis: true },
    { colKey: 'templateCode', title: '模板编码', width: 160 },
    { colKey: 'sendStatus', title: '发送状态', width: 110 },
    { colKey: 'sendTime', title: '发送时间', width: 180 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  protected override queryParams() {
    return {
      toMail: this.queryToMail().trim(),
      templateCode: this.queryTemplateCode().trim(),
      sendStatus: this.querySendStatus(),
    };
  }

  protected override resetQuery(): void {
    this.queryToMail.set('');
    this.queryTemplateCode.set('');
    this.querySendStatus.set(null);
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
}
