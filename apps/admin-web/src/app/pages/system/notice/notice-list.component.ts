import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, NoticeRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface NoticeForm {
  title: string;
  type: number;
  content: string;
  status: number;
}

const EMPTY_FORM: NoticeForm = {
  title: '',
  type: 1,
  content: '',
  status: 0,
};

@Component({
  selector: 'app-notice-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TForm,
    TFormItem,
    TInput,
    TSelect,
    TTextarea,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">通知公告</h2>
          <p class="page-subtitle">真实后端 /system/notice 接口，支持查询、新增、编辑、删除与发布。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增公告</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 220px;"
            placeholder="公告标题"
            [ngModel]="queryTitle()"
            (ngModelChange)="queryTitle.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 130px;"
            placeholder="公告类型"
            clearable
            [options]="typeOptions"
            [value]="queryType()"
            (valueChange)="queryType.set(asNumber($event))"
          />
          <t-select
            style="width: 130px;"
            placeholder="状态"
            clearable
            [options]="statusOptions"
            [value]="queryStatus()"
            (valueChange)="queryStatus.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button
            variant="outline"
            theme="danger"
            [disabled]="!selectedRowKeys().length"
            (click)="askBatchDelete()"
          >
            批量删除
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
          [selectedRowKeys]="selectedRowKeys()"
          (selectChange)="onSelectChange($event)"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="type" let-row>
            <t-tag [theme]="row.type === 2 ? 'warning' : 'primary'" variant="light">
              {{ typeText(row.type) }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '正常' : '关闭' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="default" (click)="askPush(row)">发布</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑公告' : '新增公告'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="公告标题" name="title">
          <t-input
            name="title"
            placeholder="请输入公告标题"
            [ngModel]="form().title"
            (ngModelChange)="patchForm('title', $event)"
          />
        </t-form-item>
        <t-form-item label="公告类型" name="type">
          <t-select
            [options]="typeOptions"
            [value]="form().type"
            (valueChange)="patchForm('type', asNumber($event) ?? 1)"
          />
        </t-form-item>
        <t-form-item label="公告内容" name="content">
          <t-textarea
            name="content"
            placeholder="请输入公告内容，暂用纯文本，富文本编辑器后续接入"
            style="height: 160px;"
            [ngModel]="form().content"
            (ngModelChange)="patchForm('content', $event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="patchForm('status', asNumber($event) ?? 0)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除公告"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除公告「{{ pendingDelete()?.title }}」吗？该操作不可恢复。
    </t-dialog>

    <t-dialog
      [visible]="pushVisible()"
      header="发布公告"
      [confirmBtn]="'发布'"
      [confirmLoading]="pushing()"
      (visibleChange)="pushVisible.set($event)"
      (confirm)="confirmPush()"
    >
      <p>确认发布公告「{{ pendingPush()?.title }}」吗？发布后会推送给在线的系统用户。</p>
      <t-form [labelWidth]="90">
        <t-form-item label="推送方式" name="transport">
          <t-select
            [options]="transportOptions"
            [value]="pushTransport()"
            (valueChange)="onTransportChange($event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />
  `,
})
export class NoticeListComponent extends CrudPage<NoticeRow, NoticeForm> {
  protected readonly pageUrl = '/admin-api/system/notice/page';
  protected readonly entityName = '公告';

  readonly queryTitle = signal('');
  readonly queryType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly pushVisible = signal(false);
  readonly pendingPush = signal<NoticeRow | null>(null);
  readonly pushing = signal(false);
  readonly pushTransport = signal<string>('WEBSOCKET');

  readonly transportOptions = [
    { label: 'WebSocket', value: 'WEBSOCKET' },
    { label: 'SSE', value: 'SSE' },
  ];

  readonly typeOptions = [
    { label: '通知', value: 1 },
    { label: '公告', value: 2 },
  ];
  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '关闭', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'title', title: '公告标题', width: 260 },
    { colKey: 'type', title: '类型', width: 90 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  override emptyForm(): NoticeForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      title: this.queryTitle().trim(),
      type: this.queryType(),
      status: this.queryStatus(),
    };
  }

  toForm(notice: NoticeRow): NoticeForm {
    return {
      title: notice.title,
      type: notice.type,
      content: notice.content ?? '',
      status: notice.status,
    };
  }

  protected override toPayload(form: NoticeForm): Record<string, unknown> {
    return {
      title: form.title.trim(),
      type: form.type,
      content: form.content,
      status: form.status,
    };
  }

  protected override validateForm(form: NoticeForm): string | null {
    if (!form.title.trim()) return '公告标题不能为空';
    if (!form.content.trim()) return '公告内容不能为空';
    return null;
  }

  protected override resetQuery(): void {
    this.queryTitle.set('');
    this.queryType.set(null);
    this.queryStatus.set(null);
  }

  typeText(type: number): string {
    return type === 2 ? '公告' : '通知';
  }

  askPush(row: NoticeRow): void {
    this.pendingPush.set(row);
    this.pushVisible.set(true);
  }

  onTransportChange(value: unknown): void {
    this.pushTransport.set(value === 'SSE' ? 'SSE' : 'WEBSOCKET');
  }

  async confirmPush(): Promise<void> {
    const row = this.pendingPush();
    if (!row) return;
    this.pushing.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<boolean>>('/admin-api/system/notice/push', null, {
          params: { id: row.id, transport: this.pushTransport() },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '发布失败');
      this.message.success('公告已发布');
      this.pushVisible.set(false);
      this.pendingPush.set(null);
    } catch (error) {
      this.message.error(this.errorText(error, '发布失败'));
    } finally {
      this.pushing.set(false);
    }
  }
}
