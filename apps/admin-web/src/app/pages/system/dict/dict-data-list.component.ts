import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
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
} from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, DictDataRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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
    BatchDeleteDialogComponent,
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
            (valueChange)="queryStatus.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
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
            (valueChange)="patchForm('status', asNumber($event) ?? 0)"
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
export class DictDataListComponent extends CrudPage<DictDataRow, DictDataForm> {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageUrl = '/admin-api/system/dict-data/page';
  protected readonly entityName = '字典数据';

  readonly dictType = signal(this.route.snapshot.queryParamMap.get('dictType') ?? '');

  readonly queryLabel = signal('');
  readonly queryStatus = signal<number | null>(null);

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

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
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

  override ngOnInit(): void {
    super.ngOnInit();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const next = params.get('dictType') ?? '';
      if (next === this.dictType()) return;
      this.dictType.set(next);
      this.pageNo.set(1);
      void this.load();
    });
  }

  override async load(): Promise<void> {
    if (!this.dictType()) {
      this.rows.set([]);
      this.total.set(0);
      this.pagination.update((pagination) => ({ ...pagination, total: 0 }));
      return;
    }
    await super.load();
  }

  override emptyForm(): DictDataForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      dictType: this.dictType(),
      label: this.queryLabel().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(data: DictDataRow): DictDataForm {
    return {
      label: data.label,
      value: data.value,
      sort: data.sort ?? 0,
      status: data.status,
      colorType: data.colorType || 'default',
      cssClass: data.cssClass ?? '',
      remark: data.remark ?? '',
    };
  }

  protected override toPayload(form: DictDataForm): Record<string, unknown> {
    return {
      dictType: this.dictType(),
      label: form.label.trim(),
      value: form.value.trim(),
      sort: Number(form.sort) || 0,
      status: form.status,
      colorType: form.colorType || undefined,
      cssClass: form.cssClass.trim() || undefined,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: DictDataForm): string | null {
    if (!this.dictType()) return '请先指定字典类型';
    if (!form.label.trim() || !form.value.trim()) return '字典标签和键值不能为空';
    return null;
  }

  protected override resetQuery(): void {
    this.queryLabel.set('');
    this.queryStatus.set(null);
  }

  back(): void {
    void this.router.navigate(['/system/dict']);
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/system/dict-data/export-excel', '字典数据列表.xlsx');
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
      this.message.error(this.errorText(error, '操作失败'));
    }
  }

  onDictTypeChange(value: string): void {
    this.dictType.set(value.trim());
  }

  onColorTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('colorType', single == null ? 'default' : String(single));
  }

  onSortChange(value: string | number): void {
    this.patchForm('sort', Number(value) || 0);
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
}
