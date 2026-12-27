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
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
} from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { HasPermDirective } from '../../../core/has-permission.directive';
import { NotifyTemplateRow } from '../../../core/models';
import { DictLabelPipe } from '../../../shared/dict-label.pipe';
import { DictSelectComponent } from '../../../shared/dict-select.component';

interface NotifyTemplateForm {
  name: string;
  code: string;
  nickname: string;
  content: string;
  type: number;
  paramsText: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: NotifyTemplateForm = {
  name: '',
  code: '',
  nickname: '',
  content: '',
  type: 1,
  paramsText: '',
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-notify-template-list',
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
    HasPermDirective,
    DictLabelPipe,
    DictSelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">模板管理</h2>
          <p class="page-subtitle">
            真实后端 /system/notify-template 接口，维护站内信模板。
          </p>
        </div>
        <t-button
          *hasPerm="'system:notify-template:create'"
          theme="primary"
          (click)="openCreate()"
        >
          新增模板
        </t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="模板编码"
            [ngModel]="queryCode()"
            (ngModelChange)="queryCode.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="模板名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <app-dict-select
            style="width: 150px;"
            placeholder="类型"
            type="system_notify_template_type"
            [clearable]="true"
            [value]="queryTypeText()"
            (valueChange)="onQueryTypeChange($event)"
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
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="type" let-row>
            {{ row.type | dictLabel: 'system_notify_template_type' }}
          </ng-template>
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '开启' : '禁用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button
              *hasPerm="'system:notify-template:update'"
              variant="text"
              theme="primary"
              (click)="edit(row)"
            >
              编辑
            </t-button>
            <t-button
              *hasPerm="'system:notify-template:delete'"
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
      [header]="editingId() ? '编辑站内信模板' : '新增站内信模板'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="100">
        <t-form-item label="模板编码" name="code">
          <t-input
            name="code"
            placeholder="如 system_notice"
            [ngModel]="form().code"
            (ngModelChange)="patchForm('code', $event)"
          />
        </t-form-item>
        <t-form-item label="模板名称" name="name">
          <t-input
            name="name"
            placeholder="请输入模板名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="发送人名称" name="nickname">
          <t-input
            name="nickname"
            placeholder="站内信展示的发送人"
            [ngModel]="form().nickname"
            (ngModelChange)="patchForm('nickname', $event)"
          />
        </t-form-item>
        <t-form-item label="模板类型" name="type">
          <app-dict-select
            type="system_notify_template_type"
            [value]="form().type + ''"
            (valueChange)="onFormTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="模板内容" name="content">
          <t-textarea
            name="content"
            placeholder="支持 {key} 占位符"
            [ngModel]="form().content"
            (ngModelChange)="patchForm('content', $event)"
          />
        </t-form-item>
        <t-form-item label="参数" name="params">
          <t-input
            name="params"
            placeholder="多个参数用英文逗号分隔，如 name,time"
            [ngModel]="form().paramsText"
            (ngModelChange)="patchForm('paramsText', $event)"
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
      header="删除站内信模板"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除站内信模板「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
})
export class NotifyTemplateListComponent extends CrudPage<
  NotifyTemplateRow,
  NotifyTemplateForm
> {
  protected readonly pageUrl = '/admin-api/system/notify-template/page';
  protected readonly entityName = '站内信模板';

  readonly queryCode = signal('');
  readonly queryName = signal('');
  readonly queryType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'code', title: '模板编码', width: 200 },
    { colKey: 'name', title: '模板名称', width: 200 },
    { colKey: 'nickname', title: '发送人名称', width: 160 },
    { colKey: 'type', title: '类型', width: 100 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 140, fixed: 'right' },
  ];

  override emptyForm(): NotifyTemplateForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      code: this.queryCode().trim(),
      name: this.queryName().trim(),
      type: this.queryType(),
      status: this.queryStatus(),
    };
  }

  toForm(template: NotifyTemplateRow): NotifyTemplateForm {
    return {
      name: template.name,
      code: template.code,
      nickname: template.nickname ?? '',
      content: template.content ?? '',
      type: template.type,
      paramsText: (template.params ?? []).join(','),
      status: template.status,
      remark: template.remark ?? '',
    };
  }

  protected override toPayload(form: NotifyTemplateForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      code: form.code.trim(),
      nickname: form.nickname.trim() || undefined,
      content: form.content,
      type: form.type,
      params: form.paramsText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      status: form.status,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: NotifyTemplateForm): string | null {
    return form.code.trim() && form.name.trim() ? null : '模板编码和名称不能为空';
  }

  protected override resetQuery(): void {
    this.queryCode.set('');
    this.queryName.set('');
    this.queryType.set(null);
    this.queryStatus.set(null);
  }

  onQueryTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryType.set(single == null || single === '' ? null : Number(single));
  }

  /** 字典值为字符串，查询条件为数字，这里做展示层转换。 */
  queryTypeText(): string | null {
    const type = this.queryType();
    return type == null ? null : String(type);
  }

  onFormTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('type', single == null || single === '' ? 1 : Number(single));
  }
}
