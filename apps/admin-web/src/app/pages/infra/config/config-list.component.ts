import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TSelect,
  TSwitch,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { HasPermDirective } from '../../../core/has-permission.directive';
import { ConfigRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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
    HasPermDirective,
    BatchDeleteDialogComponent,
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
        <t-button
          *hasPerm="'infra:config:create'"
          theme="primary"
          (click)="openCreate()"
        >
          新增参数
        </t-button>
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
            (valueChange)="queryType.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
          <t-button
            *hasPerm="'infra:config:delete'"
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
            <t-button
              *hasPerm="'infra:config:update'"
              variant="text"
              theme="primary"
              (click)="edit(row)"
            >
              编辑
            </t-button>
            <t-button
              *hasPerm="'infra:config:delete'"
              variant="text"
              theme="danger"
              (click)="askDelete(row)"
            >
              删除
            </t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑参数' : '新增参数'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="100">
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
            (valueChange)="patchForm('type', asNumber($event) ?? 2)"
          />
        </t-form-item>
        <t-form-item label="是否可见" name="visible">
          <t-switch
            [value]="form().visible"
            (valueChange)="patchForm('visible', $event === true)"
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
      header="删除参数"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除参数「{{ pendingDelete()?.name }}」吗？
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
export class InfraConfigListComponent extends CrudPage<ConfigRow, ConfigForm> {
  protected readonly pageUrl = '/admin-api/infra/config/page';
  protected readonly entityName = '参数';

  readonly queryCategory = signal('');
  readonly queryName = signal('');
  readonly queryKey = signal('');
  readonly queryType = signal<number | null>(null);

  readonly typeOptions = [
    { label: '系统内置', value: 1 },
    { label: '自定义', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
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

  override emptyForm(): ConfigForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      category: this.queryCategory().trim(),
      name: this.queryName().trim(),
      key: this.queryKey().trim(),
      type: this.queryType(),
    };
  }

  toForm(row: ConfigRow): ConfigForm {
    return {
      category: row.category ?? '',
      name: row.name ?? '',
      key: row.key ?? '',
      value: row.value ?? '',
      type: row.type ?? 2,
      visible: row.visible ?? true,
      remark: row.remark ?? '',
    };
  }

  protected override toPayload(form: ConfigForm): Record<string, unknown> {
    return {
      category: form.category.trim() || 'biz',
      name: form.name.trim(),
      key: form.key.trim(),
      value: form.value,
      type: form.type,
      visible: form.visible,
      remark: form.remark.trim(),
    };
  }

  protected override validateForm(form: ConfigForm): string | null {
    return form.name.trim() && form.key.trim() ? null : '参数名称与参数键名不能为空';
  }

  protected override resetQuery(): void {
    this.queryCategory.set('');
    this.queryName.set('');
    this.queryKey.set('');
    this.queryType.set(null);
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/infra/config/export-excel', '参数配置.xlsx');
  }

  /** 后端未提供 /get 详情接口，列表行即完整数据。 */
  protected override fetchDetail(row: ConfigRow): Promise<ConfigRow> {
    return Promise.resolve(row);
  }

  typeLabel(type: number): string {
    return this.typeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }
}
