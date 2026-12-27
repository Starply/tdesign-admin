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
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn, TablePageChangeEvent } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, DataSourceConfigRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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
    BatchDeleteDialogComponent,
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

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />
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
export class InfraDataSourceListComponent extends CrudPage<
  DataSourceConfigRow,
  DataSourceForm
> {
  /**
   * 后端 DataSourceConfigController 只提供 /list（无 /page），
   * 因此全量拉取后在前端做名称过滤与分页。
   */
  protected readonly pageUrl = '/admin-api/infra/data-source-config/list';
  protected readonly entityName = '数据源';

  readonly allRows = signal<DataSourceConfigRow[]>([]);
  readonly queryName = signal('');

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'name', title: '数据源名称', width: 240 },
    { colKey: 'url', title: '数据库 URL', width: 420, ellipsis: true },
    { colKey: 'username', title: '用户名', width: 160 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 160, fixed: 'right' },
  ];

  protected override get createUrl(): string {
    return '/admin-api/infra/data-source-config/create';
  }

  protected override get updateUrl(): string {
    return '/admin-api/infra/data-source-config/update';
  }

  protected override get deleteUrl(): string {
    return '/admin-api/infra/data-source-config/delete';
  }

  protected override get deleteBatchUrl(): string {
    return '/admin-api/infra/data-source-config/delete-list';
  }

  override emptyForm(): DataSourceForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {};
  }

  toForm(row: DataSourceConfigRow): DataSourceForm {
    return {
      name: row.name ?? '',
      url: row.url ?? '',
      username: row.username ?? '',
      password: row.password ?? '',
    };
  }

  protected override toPayload(form: DataSourceForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      url: form.url.trim(),
      username: form.username.trim(),
      password: form.password,
    };
  }

  protected override validateForm(form: DataSourceForm): string | null {
    return form.name.trim() && form.url.trim() && form.username.trim()
      ? null
      : '名称、URL 与用户名不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
  }

  protected override async fetchDetail(row: DataSourceConfigRow): Promise<DataSourceConfigRow> {
    return row;
  }

  override async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DataSourceConfigRow[]>>(
          '/admin-api/infra/data-source-config/list',
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.allRows.set(result.data ?? []);
      this.applyPage();
    } catch (error) {
      this.message.error(this.errorText(error, '加载数据源失败'));
    } finally {
      this.loading.set(false);
    }
  }

  override onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    this.applyPage();
  }

  private applyPage(): void {
    const keyword = this.queryName().trim().toLowerCase();
    const filtered = keyword
      ? this.allRows().filter((row) => row.name?.toLowerCase().includes(keyword))
      : this.allRows();
    const start = (this.pageNo() - 1) * this.pageSize();
    this.rows.set(filtered.slice(start, start + this.pageSize()));
    this.total.set(filtered.length);
    this.pagination.set({
      current: this.pageNo(),
      pageSize: this.pageSize(),
      total: filtered.length,
      showJumper: true,
    });
  }
}
