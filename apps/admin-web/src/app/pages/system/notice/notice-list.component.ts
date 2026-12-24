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
  TForm,
  TFormItem,
  TInput,
  TMessageService,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, NoticeRow, PageResult } from '../../../core/models';

interface NoticeForm {
  title: string;
  type: number;
  content: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: NoticeForm = {
  title: '',
  type: 1,
  content: '',
  status: 0,
  remark: '',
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
            (valueChange)="onQueryTypeChange($event)"
          />
          <t-select
            style="width: 130px;"
            placeholder="状态"
            clearable
            [options]="statusOptions"
            [value]="queryStatus()"
            (valueChange)="onQueryStatusChange($event)"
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
            (valueChange)="onFormTypeChange($event)"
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
            (valueChange)="onFormStatusChange($event)"
          />
        </t-form-item>
        <t-form-item label="备注" name="remark">
          <t-textarea
            name="remark"
            placeholder="请输入备注"
            [ngModel]="form().remark"
            (ngModelChange)="patchForm('remark', $event)"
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
      确认发布公告「{{ pendingPush()?.title }}」吗？发布后会推送给系统用户。
    </t-dialog>
  `,
})
export class NoticeListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<NoticeRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryTitle = signal('');
  readonly queryType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly pushVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<NoticeRow | null>(null);
  readonly pendingPush = signal<NoticeRow | null>(null);
  readonly saving = signal(false);
  readonly pushing = signal(false);
  readonly form = signal<NoticeForm>({ ...EMPTY_FORM });

  readonly typeOptions = [
    { label: '通知', value: 1 },
    { label: '公告', value: 2 },
  ];
  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '关闭', value: 1 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'title', title: '公告标题', width: 260 },
    { colKey: 'type', title: '类型', width: 90 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 200 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<NoticeRow>>>('/admin-api/system/notice/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            title: this.queryTitle().trim(),
            ...(this.queryType() == null ? {} : { type: this.queryType()! }),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载公告失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryTitle.set('');
    this.queryType.set(null);
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onQueryTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryType.set(single == null || single === '' ? null : Number(single));
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  async edit(row: NoticeRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<NoticeRow>>('/admin-api/system/notice/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取公告失败');
      const notice = result.data;
      this.editingId.set(notice.id);
      this.form.set({
        title: notice.title,
        type: notice.type,
        content: notice.content ?? '',
        status: notice.status,
        remark: notice.remark ?? '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取公告失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.title.trim()) {
      this.message.warning('公告标题不能为空');
      return;
    }
    if (!form.content.trim()) {
      this.message.warning('公告内容不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        title: form.title.trim(),
        type: form.type,
        content: form.content,
        status: form.status,
        remark: form.remark.trim() || undefined,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/notice/update'
            : '/admin-api/system/notice/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新公告' : '已新增公告');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askPush(row: NoticeRow): void {
    this.pendingPush.set(row);
    this.pushVisible.set(true);
  }

  async confirmPush(): Promise<void> {
    const row = this.pendingPush();
    if (!row) return;
    this.pushing.set(true);
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/notice/push', null, {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '发布失败');
      this.message.success('公告已发布');
      this.pushVisible.set(false);
      this.pendingPush.set(null);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '发布失败');
    } finally {
      this.pushing.set(false);
    }
  }

  askDelete(row: NoticeRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/notice/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除公告');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.rows().length === 1 && this.pageNo() > 1) this.pageNo.update((n) => n - 1);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  onFormTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('type', single == null || single === '' ? 1 : Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  patchForm<K extends keyof NoticeForm>(key: K, value: NoticeForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  typeText(type: number): string {
    return type === 2 ? '公告' : '通知';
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
