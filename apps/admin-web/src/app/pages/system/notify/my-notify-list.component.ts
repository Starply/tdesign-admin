import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TSelect,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
} from '@tdesign-ng/components';

import { ReadOnlyPage } from '../../../core/crud-page';
import { ApiResult, NotifyMessageRow } from '../../../core/models';

@Component({
  selector: 'app-my-notify-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">我的站内信</h2>
          <p class="page-subtitle">查看当前账号收到的站内信，支持标记已读与批量已读。</p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-select
            style="width: 140px;"
            placeholder="是否已读"
            clearable
            [options]="readOptions"
            [value]="queryReadStatus()"
            (valueChange)="onReadChange($event)"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button
            variant="outline"
            [disabled]="!selectedRowKeys().length"
            (click)="markReadSelected()"
          >
            标记已读
          </t-button>
          <t-button variant="outline" (click)="markAllRead()">全部已读</t-button>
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
          [selectedRowKeys]="selectedRowKeys()"
          (selectChange)="onSelectChange($event)"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="templateType" let-row>
            <t-tag variant="light" theme="primary">{{ typeLabel(row.templateType) }}</t-tag>
          </ng-template>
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
            <t-button
              variant="text"
              [theme]="row.readStatus ? 'primary' : 'warning'"
              (click)="openDetail(row)"
            >
              {{ row.readStatus ? '详情' : '已读' }}
            </t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="detailVisible()"
      header="站内信详情"
      [footer]="false"
      [width]="680"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as message) {
        <div class="detail">
          <div class="detail__row"><span>发送人</span><b>{{ message.templateNickname || '-' }}</b></div>
          <div class="detail__row"><span>发送时间</span><b>{{ formatTime(message.createTime) }}</b></div>
          <div class="detail__row"><span>类型</span><b>{{ typeLabel(message.templateType) }}</b></div>
          <div class="detail__row"><span>消息内容</span><b>{{ message.templateContent || '-' }}</b></div>
          <div class="detail__row"><span>模板参数</span><b>{{ paramsText(message) }}</b></div>
          <div class="detail__row"><span>是否已读</span><b>{{ message.readStatus ? '已读' : '未读' }}</b></div>
          <div class="detail__row"><span>阅读时间</span><b>{{ formatTime(message.readTime) }}</b></div>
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
        width: 84px;
        flex: none;
        color: var(--app-text-secondary);
      }

      .detail__row b {
        min-width: 0;
        flex: 1;
        font-weight: 400;
        word-break: break-all;
      }
    `,
  ],
})
export class MyNotifyListComponent extends ReadOnlyPage<NotifyMessageRow> {
  protected readonly pageUrl = '/admin-api/system/notify-message/my-page';
  protected readonly entityName = '站内信';

  readonly queryReadStatus = signal<boolean | null>(null);
  readonly selected = signal<NotifyMessageRow | null>(null);
  readonly detailVisible = signal(false);

  readonly readOptions = [
    { label: '未读', value: false },
    { label: '已读', value: true },
  ];

  readonly typeOptions = [
    { label: '通知', value: 1 },
    { label: '公告', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'templateNickname', title: '发送人', width: 160 },
    { colKey: 'createTime', title: '发送时间', width: 170 },
    { colKey: 'templateType', title: '类型', width: 90 },
    { colKey: 'templateContent', title: '消息内容', width: 380, ellipsis: true },
    { colKey: 'readStatus', title: '是否已读', width: 100 },
    { colKey: 'readTime', title: '阅读时间', width: 170 },
    { colKey: 'op', title: '操作', width: 90, fixed: 'right' },
  ];

  protected override queryParams() {
    return {
      readStatus: this.queryReadStatus(),
    };
  }

  protected override resetQuery(): void {
    this.queryReadStatus.set(null);
  }

  onReadChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryReadStatus.set(single == null || single === '' ? null : Boolean(single));
  }

  typeLabel(type?: number): string {
    return this.typeOptions.find((item) => item.value === type)?.label ?? '-';
  }

  paramsText(message: NotifyMessageRow): string {
    return message.templateParams && Object.keys(message.templateParams).length
      ? JSON.stringify(message.templateParams)
      : '-';
  }

  formatTime(time?: number): string {
    return time ? new Date(time).toLocaleString('zh-CN', { hour12: false }) : '-';
  }

  async openDetail(row: NotifyMessageRow): Promise<void> {
    if (!row.readStatus) {
      await this.markRead([row.id]);
      row = { ...row, readStatus: true, readTime: Date.now() };
    }
    this.selected.set(row);
    this.detailVisible.set(true);
  }

  async markReadSelected(): Promise<void> {
    const ids = this.selectedRowKeys().map(Number);
    if (!ids.length) {
      this.message.warning('请先选择站内信');
      return;
    }
    await this.markRead(ids);
  }

  async markAllRead(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>(
          '/admin-api/system/notify-message/update-all-read',
          null,
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '操作失败');
      this.message.success('全部标记已读成功');
      this.notifyUnreadChanged();
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '操作失败'));
    }
  }

  private async markRead(ids: number[]): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/notify-message/update-read', null, {
          params: { ids },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '标记已读失败');
      this.message.success('标记已读成功');
      this.notifyUnreadChanged();
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '标记已读失败'));
    }
  }

  private notifyUnreadChanged(): void {
    window.dispatchEvent(new Event('notify-unread-changed'));
  }
}
