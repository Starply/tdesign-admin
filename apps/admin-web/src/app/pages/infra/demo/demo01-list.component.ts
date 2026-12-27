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
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { Demo01ContactRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface Demo01Form {
  name: string;
  sex: number;
  birthday: string;
  description: string;
  avatar: string;
}

const EMPTY_FORM: Demo01Form = {
  name: '',
  sex: 1,
  birthday: '',
  description: '',
  avatar: '',
};

@Component({
  selector: 'app-infra-demo01-list',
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
          <h2 class="page-title">单表（增删改查）</h2>
          <p class="page-subtitle">
            真实后端 /infra/demo01-contact 接口，标准的单表 CRUD 示例。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增联系人</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="姓名"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 130px;"
            placeholder="性别"
            clearable
            [options]="sexOptions"
            [value]="querySex()"
            (valueChange)="querySex.set(asNumber($event))"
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
          <ng-template tTableCell="sex" let-row>
            <t-tag [theme]="row.sex === 1 ? 'primary' : 'warning'" variant="light">
              {{ sexLabel(row.sex) }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="birthday" let-row>
            {{ row.birthday | date: 'yyyy-MM-dd' }}
          </ng-template>
          <ng-template tTableCell="description" let-row>
            <span class="ellipsis">{{ row.description || '-' }}</span>
          </ng-template>
          <ng-template tTableCell="avatar" let-row>
            @if (row.avatar) {
              <img class="avatar" [src]="row.avatar" alt="avatar" />
            } @else {
              -
            }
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
      [header]="editingId() ? '编辑联系人' : '新增联系人'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="680"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="100">
        <t-form-item label="姓名" name="name">
          <t-input
            name="name"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="性别" name="sex">
          <t-select
            [options]="sexOptions"
            [value]="form().sex"
            (valueChange)="patchForm('sex', asNumber($event) ?? 1)"
          />
        </t-form-item>
        <t-form-item label="生日" name="birthday">
          <t-input
            name="birthday"
            placeholder="格式：yyyy-MM-dd"
            [ngModel]="form().birthday"
            (ngModelChange)="patchForm('birthday', $event)"
          />
        </t-form-item>
        <t-form-item label="头像地址" name="avatar">
          <t-input
            name="avatar"
            placeholder="图片 URL"
            [ngModel]="form().avatar"
            (ngModelChange)="patchForm('avatar', $event)"
          />
        </t-form-item>
        <t-form-item label="描述" name="description">
          <t-textarea
            name="description"
            placeholder="演示字段，后端按富文本存储"
            [ngModel]="form().description"
            (ngModelChange)="patchForm('description', $event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除联系人"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除联系人「{{ pendingDelete()?.name }}」吗？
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
      .ellipsis {
        display: inline-block;
        max-width: 320px;
        overflow: hidden;
        text-overflow: ellipsis;
        vertical-align: middle;
        white-space: nowrap;
      }

      .avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        object-fit: cover;
      }
    `,
  ],
})
export class InfraDemo01ListComponent extends CrudPage<Demo01ContactRow, Demo01Form> {
  protected readonly pageUrl = '/admin-api/infra/demo01-contact/page';
  protected readonly entityName = '联系人';

  readonly queryName = signal('');
  readonly querySex = signal<number | null>(null);

  readonly sexOptions = [
    { label: '男', value: 1 },
    { label: '女', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'id', title: '编号', width: 80 },
    { colKey: 'name', title: '姓名', width: 160 },
    { colKey: 'sex', title: '性别', width: 90 },
    { colKey: 'birthday', title: '生日', width: 130 },
    { colKey: 'description', title: '描述', width: 280 },
    { colKey: 'avatar', title: '头像', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 130, fixed: 'right' },
  ];

  override emptyForm(): Demo01Form {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      sex: this.querySex(),
    };
  }

  toForm(row: Demo01ContactRow): Demo01Form {
    return {
      name: row.name ?? '',
      sex: row.sex ?? 1,
      birthday: this.toDateText(row.birthday),
      description: row.description ?? '',
      avatar: row.avatar ?? '',
    };
  }

  protected override toPayload(form: Demo01Form): Record<string, unknown> {
    return {
      name: form.name.trim(),
      sex: form.sex,
      birthday: this.toTimestamp(form.birthday),
      description: form.description,
      avatar: form.avatar.trim(),
    };
  }

  protected override validateForm(form: Demo01Form): string | null {
    return form.name.trim() ? null : '姓名不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.querySex.set(null);
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/infra/demo01-contact/export-excel', '示例联系人.xlsx');
  }

  sexLabel(sex?: number): string {
    return this.sexOptions.find((item) => item.value === sex)?.label ?? '-';
  }

  private toDateText(timestamp?: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  private toTimestamp(text: string): number | null {
    if (!text.trim()) return null;
    const parsed = Date.parse(`${text.trim()}T00:00:00`);
    return Number.isNaN(parsed) ? null : parsed;
  }
}
