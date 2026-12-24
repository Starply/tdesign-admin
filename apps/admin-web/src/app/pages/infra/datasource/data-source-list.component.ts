import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn, TablePageChangeEvent } from '@tdesign-ng/components';

import { ApiResult, DataSourceConfigRow } from '../../../core/models';

interface DataSourceForm {
  name: string;
  url: string;
  username: string;
  password: string;
}

const EMPTY_FORM: DataSourceForm = {
  name: '',
  url: '',
  username: '',
  password: '',
};

@Component({
  selector: 'app-infra-data-source-list',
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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">数据源配置</h2>
          <p class="page-subtitle">
            真实后端 /infra/data-source-config 接口，供代码生成读取数据库元数据。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增数据源</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 220px;"
            placeholder="数据源名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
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
          <ng-template tTableCell="name" let-row>
            {{ row.name }}
            @if (row.id === 0) {
              <t-tag theme="success" variant="light">主数据源</t-tag>
            }
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            @if (row.id === 0) {
              <span class="page-subtitle">内置主库</span>
            } @else {
              <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
              <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
            }
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑数据源' : '新增数据源'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="680"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="100">
        <t-form-item label="数据源名称" name="name">
          <t-input
            name="name"
            placeholder="请输入数据源名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="数据库 URL" name="url">
          <t-input
            name="url"
            placeholder="jdbc:mysql://127.0.0.1:3306/ruoyi-pro?useSSL=false"
            [ngModel]="form().url"
            (ngModelChange)="patchForm('url', $event)"
          />
        </t-form-item>
        <t-form-item label="用户名" name="username">
          <t-input
            name="username"
            [ngModel]="form().username"
            (ngModelChange)="patchForm('username', $event)"
          />
        </t-form-item>
        <t-form-item label="密码" name="password">
          <t-input
            name="password"
            type="password"
            [ngModel]="form().password"
            (ngModelChange)="patchForm('password', $event)"
          />
        </t-form-item>
      </t-form>
      <p class="tip">保存时后端会真实连接该数据库，连接失败会直接返回错误信息。</p>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除数据源"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除数据源「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
  styles: [
    `
      .tip {
        margin: 8px 0 0;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }
    `,
  ],
})
export class InfraDataSourceListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  /**
   * 后端 DataSourceConfigController 只提供 /list（无 /page），
   * 因此全量拉取后在前端做名称过滤与分页。
   */
  readonly allRows = signal<DataSourceConfigRow[]>([]);
  readonly loading = signal(false);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly queryName = signal('');

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<DataSourceConfigRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<DataSourceForm>({ ...EMPTY_FORM });

  private readonly filteredRows = computed(() => {
    const keyword = this.queryName().trim().toLowerCase();
    if (!keyword) return this.allRows();
    return this.allRows().filter((row) => row.name?.toLowerCase().includes(keyword));
  });

  readonly total = computed(() => this.filteredRows().length);

  readonly rows = computed(() => {
    const start = (this.pageNo() - 1) * this.pageSize();
    return this.filteredRows().slice(start, start + this.pageSize());
  });

  readonly pagination = computed(() => ({
    current: this.pageNo(),
    pageSize: this.pageSize(),
    total: this.total(),
    showJumper: true,
  }));

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '数据源名称', width: 240 },
    { colKey: 'url', title: '数据库 URL', width: 420, ellipsis: true },
    { colKey: 'username', title: '用户名', width: 160 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 160, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DataSourceConfigRow[]>>('/admin-api/infra/data-source-config/list'),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.allRows.set(result.data ?? []);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载数据源失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
  }

  reset(): void {
    this.queryName.set('');
    this.pageNo.set(1);
  }

  patchForm<K extends keyof DataSourceForm>(key: K, value: DataSourceForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  edit(row: DataSourceConfigRow): void {
    this.editingId.set(row.id);
    this.form.set({
      name: row.name ?? '',
      url: row.url ?? '',
      username: row.username ?? '',
      password: row.password ?? '',
    });
    this.dialogVisible.set(true);
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim() || !form.url.trim() || !form.username.trim()) {
      this.message.warning('名称、URL 与用户名不能为空');
      return;
    }
    this.saving.set(true);
    try {
      const payload = {
        name: form.name.trim(),
        url: form.url.trim(),
        username: form.username.trim(),
        password: form.password,
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>('/admin-api/infra/data-source-config/update', payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>('/admin-api/infra/data-source-config/create', payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '数据源已更新' : '数据源已创建');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存数据源失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: DataSourceConfigRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/data-source-config/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('数据源已删除');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除数据源失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
  }
}
