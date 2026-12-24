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
  TSwitch,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  SwitchValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, ConfigRow, PageResult } from '../../../core/models';

interface ConfigForm {
  category: string;
  name: string;
  key: string;
  value: string;
  type: number;
  visible: boolean;
  remark: string;
}

const EMPTY_FORM: ConfigForm = {
  category: 'biz',
  name: '',
  key: '',
  value: '',
  type: 2,
  visible: true,
  remark: '',
};

@Component({
  selector: 'app-infra-config-list',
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
    TSwitch,
    TTextarea,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">配置管理</h2>
          <p class="page-subtitle">
            真实后端 /infra/config 接口，维护参数配置（分类 / 键名 / 键值）。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增参数</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 160px;"
            placeholder="参数分类"
            [ngModel]="queryCategory()"
            (ngModelChange)="queryCategory.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="参数名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="参数键名"
            [ngModel]="queryKey()"
            (ngModelChange)="queryKey.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 130px;"
            placeholder="参数类型"
            clearable
            [options]="typeOptions"
            [value]="queryType()"
            (valueChange)="onQueryTypeChange($event)"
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
            <t-tag [theme]="row.type === 1 ? 'warning' : 'primary'" variant="light">
              {{ typeLabel(row.type) }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="visible" let-row>
            <t-tag [theme]="row.visible ? 'success' : 'default'" variant="light">
              {{ row.visible ? '可见' : '隐藏' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑参数' : '新增参数'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="680"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="100">
        <t-form-item label="参数分类" name="category">
          <t-input
            name="category"
            placeholder="如 biz / system / ui"
            [ngModel]="form().category"
            (ngModelChange)="patchForm('category', $event)"
          />
        </t-form-item>
        <t-form-item label="参数名称" name="name">
          <t-input
            name="name"
            placeholder="请输入参数名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="参数键名" name="key">
          <t-input
            name="key"
            placeholder="如 system.user.init-password"
            [ngModel]="form().key"
            (ngModelChange)="patchForm('key', $event)"
          />
        </t-form-item>
        <t-form-item label="参数键值" name="value">
          <t-textarea
            name="value"
            placeholder="请输入参数值"
            [ngModel]="form().value"
            (ngModelChange)="patchForm('value', $event)"
          />
        </t-form-item>
        <t-form-item label="参数类型" name="type">
          <t-select
            [options]="typeOptions"
            [value]="form().type"
            (valueChange)="onFormTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="是否可见" name="visible">
          <t-switch [value]="form().visible" (valueChange)="onVisibleChange($event)" />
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
      header="删除参数"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除参数「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
})
export class InfraConfigListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<ConfigRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryCategory = signal('');
  readonly queryName = signal('');
  readonly queryKey = signal('');
  readonly queryType = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<ConfigRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<ConfigForm>({ ...EMPTY_FORM });

  readonly typeOptions = [
    { label: '系统内置', value: 1 },
    { label: '自定义', value: 2 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'category', title: '参数分类', width: 130 },
    { colKey: 'name', title: '参数名称', width: 220, ellipsis: true },
    { colKey: 'key', title: '参数键名', width: 260, ellipsis: true },
    { colKey: 'value', title: '参数键值', width: 200, ellipsis: true },
    { colKey: 'type', title: '参数类型', width: 110 },
    { colKey: 'visible', title: '是否可见', width: 100 },
    { colKey: 'remark', title: '备注', width: 220, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 130, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<ConfigRow>>>('/admin-api/infra/config/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            category: this.queryCategory().trim(),
            name: this.queryName().trim(),
            key: this.queryKey().trim(),
            ...(this.queryType() == null ? {} : { type: this.queryType()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载配置失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryCategory.set('');
    this.queryName.set('');
    this.queryKey.set('');
    this.queryType.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  typeLabel(type: number): string {
    return this.typeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }

  onQueryTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryType.set(single == null || single === '' ? null : Number(single));
  }

  onFormTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('type', single == null || single === '' ? 2 : Number(single));
  }

  onVisibleChange(value: SwitchValue): void {
    this.patchForm('visible', value === true);
  }

  patchForm<K extends keyof ConfigForm>(key: K, value: ConfigForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  edit(row: ConfigRow): void {
    this.editingId.set(row.id);
    this.form.set({
      category: row.category ?? '',
      name: row.name ?? '',
      key: row.key ?? '',
      value: row.value ?? '',
      type: row.type ?? 2,
      visible: row.visible ?? true,
      remark: row.remark ?? '',
    });
    this.dialogVisible.set(true);
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim() || !form.key.trim()) {
      this.message.warning('参数名称与参数键名不能为空');
      return;
    }
    this.saving.set(true);
    try {
      const payload = {
        category: form.category.trim() || 'biz',
        name: form.name.trim(),
        key: form.key.trim(),
        value: form.value,
        type: form.type,
        visible: form.visible,
        remark: form.remark.trim(),
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>('/admin-api/infra/config/update', payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>('/admin-api/infra/config/create', payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '参数已更新' : '参数已创建');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存配置失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: ConfigRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/config/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('参数已删除');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除配置失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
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
