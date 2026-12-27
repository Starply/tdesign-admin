import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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

import { ApiResult, DictDataRow, PageResult } from '../../../core/models';

interface DictDataForm {
  label: string;
  value: string;
  sort: number;
  status: number;
  colorType: string;
  cssClass: string;
  remark: string;
}

const EMPTY_FORM: DictDataForm = {
  label: '',
  value: '',
  sort: 0,
  status: 0,
  colorType: 'default',
  cssClass: '',
  remark: '',
};

@Component({
  selector: 'app-dict-data-list',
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
          <h2 class="page-title">字典数据</h2>
          <p class="page-subtitle">
            当前字典类型：<strong>{{ dictType() || '未指定' }}</strong>
          </p>
        </div>
        <div class="toolbar">
          <t-button variant="outline" (click)="back()">返回字典列表</t-button>
          <t-button theme="primary" [disabled]="!dictType()" (click)="openCreate()">
            新增字典数据
          </t-button>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 220px;"
            placeholder="字典类型，如 system_user_sex"
            [ngModel]="dictType()"
            (ngModelChange)="onDictTypeChange($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="字典标签"
            [ngModel]="queryLabel()"
            (ngModelChange)="queryLabel.set($event)"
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
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="label" let-row>
            <t-tag [theme]="colorTheme(row.colorType)" variant="light">{{ row.label }}</t-tag>
          </ng-template>
          <ng-template tTableCell="colorType" let-row>
            {{ colorText(row.colorType) }}
          </ng-template>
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
      [header]="editingId() ? '编辑字典数据' : '新增字典数据'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="96">
        <t-form-item label="字典类型" name="dictType">
          <t-input [ngModel]="dictType()" disabled />
        </t-form-item>
        <t-form-item label="字典标签" name="label">
          <t-input
            name="label"
            placeholder="展示给用户看的文案"
            [ngModel]="form().label"
            (ngModelChange)="patchForm('label', $event)"
          />
        </t-form-item>
        <t-form-item label="字典键值" name="value">
          <t-input
            name="value"
            placeholder="存入数据库的值"
            [ngModel]="form().value"
            (ngModelChange)="patchForm('value', $event)"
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
        <t-form-item label="颜色类型" name="colorType">
          <t-select
            [options]="colorOptions"
            [value]="form().colorType"
            (valueChange)="onColorTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="CSS 类名" name="cssClass">
          <t-input
            name="cssClass"
            placeholder="可选，自定义样式类"
            [ngModel]="form().cssClass"
            (ngModelChange)="patchForm('cssClass', $event)"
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
      header="删除字典数据"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除字典数据「{{ pendingDelete()?.label }}」吗？该操作不可恢复。
    </t-dialog>
  `,
})
export class DictDataListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly dictType = signal(this.route.snapshot.queryParamMap.get('dictType') ?? '');
  readonly rows = signal<DictDataRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryLabel = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<DictDataRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<DictDataForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];
  readonly colorOptions = [
    { label: '默认', value: 'default' },
    { label: '主要', value: 'primary' },
    { label: '成功', value: 'success' },
    { label: '信息', value: 'info' },
    { label: '警告', value: 'warning' },
    { label: '危险', value: 'danger' },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'label', title: '字典标签', width: 160 },
    { colKey: 'value', title: '字典键值', width: 140 },
    { colKey: 'sort', title: '排序', width: 80 },
    { colKey: 'colorType', title: '颜色类型', width: 110 },
    { colKey: 'cssClass', title: 'CSS 类名', width: 160 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 160 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = params.get('dictType') ?? '';
      if (next === this.dictType()) return;
      this.dictType.set(next);
      this.pageNo.set(1);
      if (next) void this.load();
    });
    if (this.dictType()) void this.load();
  }

  async load(): Promise<void> {
    if (!this.dictType()) {
      this.rows.set([]);
      this.total.set(0);
      return;
    }
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<DictDataRow>>>('/admin-api/system/dict-data/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            dictType: this.dictType(),
            label: this.queryLabel().trim(),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载字典数据失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryLabel.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onDictTypeChange(value: string): void {
    this.dictType.set(value.trim());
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

  back(): void {
    void this.router.navigate(['/system/dict']);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  async edit(row: DictDataRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DictDataRow>>('/admin-api/system/dict-data/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取字典数据失败');
      const data = result.data;
      this.editingId.set(data.id);
      this.form.set({
        label: data.label,
        value: data.value,
        sort: data.sort ?? 0,
        status: data.status,
        colorType: data.colorType || 'default',
        cssClass: data.cssClass ?? '',
        remark: data.remark ?? '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取字典数据失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!this.dictType()) {
      this.message.warning('请先指定字典类型');
      return;
    }
    if (!form.label.trim() || !form.value.trim()) {
      this.message.warning('字典标签和键值不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        dictType: this.dictType(),
        label: form.label.trim(),
        value: form.value.trim(),
        sort: Number(form.sort) || 0,
        status: form.status,
        colorType: form.colorType || undefined,
        cssClass: form.cssClass.trim() || undefined,
        remark: form.remark.trim() || undefined,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/dict-data/update'
            : '/admin-api/system/dict-data/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新字典数据' : '已新增字典数据');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleStatus(row: DictDataRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/dict-data/update', {
          id: row.id,
          dictType: row.dictType,
          label: row.label,
          value: row.value,
          sort: row.sort,
          status: nextStatus,
          colorType: row.colorType,
          cssClass: row.cssClass,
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

  askDelete(row: DictDataRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/dict-data/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除字典数据');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.rows().length === 1 && this.pageNo() > 1) this.pageNo.update((n) => n - 1);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  onColorTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('colorType', single == null ? 'default' : String(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onSortChange(value: string): void {
    this.patchForm('sort', Number(value) || 0);
  }

  patchForm<K extends keyof DictDataForm>(key: K, value: DictDataForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  colorTheme(colorType?: string): 'default' | 'primary' | 'success' | 'warning' | 'danger' {
    switch (colorType) {
      case 'primary':
        return 'primary';
      case 'success':
        return 'success';
      case 'warning':
        return 'warning';
      case 'danger':
        return 'danger';
      case 'info':
        return 'primary';
      default:
        return 'default';
    }
  }

  colorText(colorType?: string): string {
    return (
      this.colorOptions.find((item) => item.value === (colorType || 'default'))?.label ?? '默认'
    );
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
