import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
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
import { ApiResult, DictTypeRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface DictTypeForm {
  name: string;
  type: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: DictTypeForm = {
  name: '',
  type: '',
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-dict-type-list',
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
          <h2 class="page-title">字典管理</h2>
          <p class="page-subtitle">真实后端 /system/dict-type 接口，维护字典类型并进入对应的字典数据。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增字典</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="字典名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="字典类型"
            [ngModel]="queryType()"
            (ngModelChange)="queryType.set($event)"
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
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '正常' : '停用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="openData(row)">字典数据</t-button>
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
      [header]="editingId() ? '编辑字典' : '新增字典'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="640"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="字典名称" name="name">
          <t-input
            name="name"
            placeholder="请输入字典名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="字典类型" name="type">
          <t-input
            name="type"
            placeholder="如 system_user_sex"
            [disabled]="!!editingId()"
            [ngModel]="form().type"
            (ngModelChange)="patchForm('type', $event)"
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
      header="删除字典"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除字典「{{ pendingDelete()?.name }}」吗？字典下的字典数据需先清理。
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
export class DictTypeListComponent extends CrudPage<DictTypeRow, DictTypeForm> {
  private readonly router = inject(Router);

  protected readonly pageUrl = '/admin-api/system/dict-type/page';
  protected readonly entityName = '字典';

  readonly queryName = signal('');
  readonly queryType = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'name', title: '字典名称', width: 180 },
    { colKey: 'type', title: '字典类型', width: 220 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 200 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 280, fixed: 'right' },
  ];

  override emptyForm(): DictTypeForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      type: this.queryType().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(dict: DictTypeRow): DictTypeForm {
    return {
      name: dict.name,
      type: dict.type,
      status: dict.status,
      remark: dict.remark ?? '',
    };
  }

  protected override toPayload(form: DictTypeForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      type: form.type.trim(),
      status: form.status,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: DictTypeForm): string | null {
    return form.name.trim() && form.type.trim() ? null : '字典名称和类型不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryType.set('');
    this.queryStatus.set(null);
  }

  openData(row: DictTypeRow): void {
    void this.router.navigate(['/system/dict/data'], {
      queryParams: { dictType: row.type },
    });
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/system/dict-type/export-excel', '字典类型列表.xlsx');
  }

  async toggleStatus(row: DictTypeRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/dict-type/update', {
          id: row.id,
          name: row.name,
          type: row.type,
          status: nextStatus,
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
}
