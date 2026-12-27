import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TInput,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { ReadOnlyPage } from '../../../core/crud-page';
import { OperateLogRow } from '../../../core/models';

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
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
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
export class OperateLogListComponent extends ReadOnlyPage<OperateLogRow> {
  protected readonly pageUrl = '/admin-api/system/operate-log/page';
  protected readonly entityName = '操作日志';

  readonly queryType = signal('');
  readonly queryAction = signal('');

  readonly selected = signal<OperateLogRow | null>(null);
  readonly detailVisible = signal(false);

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

  protected override queryParams() {
    return {
      type: this.queryType().trim(),
      action: this.queryAction().trim(),
    };
  }

  protected override resetQuery(): void {
    this.queryType.set('');
    this.queryAction.set('');
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/system/operate-log/export-excel', '操作日志.xlsx');
  }

  showDetail(row: OperateLogRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
  }
}
