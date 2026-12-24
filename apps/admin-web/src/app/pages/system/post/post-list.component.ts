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

import { ApiResult, PageResult, PostRow } from '../../../core/models';

interface PostForm {
  name: string;
  code: string;
  sort: number;
  status: number;
  remark: string;
}

const EMPTY_FORM: PostForm = {
  name: '',
  code: '',
  sort: 0,
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-post-list',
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
          <h2 class="page-title">岗位管理</h2>
          <p class="page-subtitle">真实后端 /system/post 接口，支持查询、分页、新增、编辑、删除与状态切换。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增岗位</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="岗位名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="岗位编码"
            [ngModel]="queryCode()"
            (ngModelChange)="queryCode.set($event)"
            (enter)="search()"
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
          [data]="posts()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '正常' : '停用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="default" (click)="toggleStatus(row)">
              {{ row.status === 0 ? '停用' : '启用' }}
            </t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑岗位' : '新增岗位'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="640"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="岗位名称" name="name">
          <t-input
            name="name"
            placeholder="请输入岗位名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="岗位编码" name="code">
          <t-input
            name="code"
            placeholder="如 frontend_engineer"
            [disabled]="!!editingId()"
            [ngModel]="form().code"
            (ngModelChange)="patchForm('code', $event)"
          />
        </t-form-item>
        <t-form-item label="显示排序" name="sort">
          <t-input
            name="sort"
            type="number"
            [ngModel]="form().sort"
            (ngModelChange)="onSortChange($event)"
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
      header="删除岗位"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除岗位「{{ pendingDelete()?.name }}」吗？该操作不可恢复。
    </t-dialog>
  `,
})
export class PostListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly posts = signal<PostRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryCode = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<PostRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<PostForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '岗位名称', width: 160 },
    { colKey: 'code', title: '岗位编码', width: 200 },
    { colKey: 'sort', title: '排序', width: 90 },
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
        this.http.get<ApiResult<PageResult<PostRow>>>('/admin-api/system/post/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            name: this.queryName().trim(),
            code: this.queryCode().trim(),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.posts.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载岗位失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryName.set('');
    this.queryCode.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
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

  async edit(row: PostRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PostRow>>('/admin-api/system/post/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取岗位失败');
      const post = result.data;
      this.editingId.set(post.id);
      this.form.set({
        name: post.name,
        code: post.code,
        sort: post.sort ?? 0,
        status: post.status,
        remark: post.remark ?? '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取岗位失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim() || !form.code.trim()) {
      this.message.warning('岗位名称和编码不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        name: form.name.trim(),
        code: form.code.trim(),
        sort: Number(form.sort) || 0,
        status: form.status,
        remark: form.remark.trim() || undefined,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/post/update'
            : '/admin-api/system/post/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新岗位' : '已新增岗位');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleStatus(row: PostRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/post/update', {
          id: row.id,
          name: row.name,
          code: row.code,
          sort: row.sort,
          status: nextStatus,
          remark: row.remark,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '操作失败');
      this.message.success(nextStatus === 0 ? '已启用' : '已停用');
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '操作失败');
    }
  }

  askDelete(row: PostRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/post/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除岗位');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.posts().length === 1 && this.pageNo() > 1) this.pageNo.update((n) => n - 1);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onSortChange(value: string): void {
    this.patchForm('sort', Number(value) || 0);
  }

  patchForm<K extends keyof PostForm>(key: K, value: PostForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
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
