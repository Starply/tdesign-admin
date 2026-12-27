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
import { SmsChannelRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface SmsChannelForm {
  signature: string;
  code: string;
  status: number;
  apiKey: string;
  apiSecret: string;
  remark: string;
}

const EMPTY_FORM: SmsChannelForm = {
  signature: '',
  code: '',
  status: 0,
  apiKey: '',
  apiSecret: '',
  remark: '',
};

@Component({
  selector: 'app-sms-channel-list',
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
          <h2 class="page-title">短信渠道</h2>
          <p class="page-subtitle">
            真实后端 /system/sms-channel 接口，维护短信服务商的签名与密钥。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增渠道</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="短信签名"
            [ngModel]="querySignature()"
            (ngModelChange)="querySignature.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="渠道编码"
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
            (valueChange)="queryStatus.set(asNumber($event))"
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
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '开启' : '禁用' }}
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
      [header]="editingId() ? '编辑短信渠道' : '新增短信渠道'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="640"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="110">
        <t-form-item label="短信签名" name="signature">
          <t-input
            name="signature"
            placeholder="请输入短信签名"
            [ngModel]="form().signature"
            (ngModelChange)="patchForm('signature', $event)"
          />
        </t-form-item>
        <t-form-item label="渠道编码" name="code">
          <t-input
            name="code"
            placeholder="如 TENCENT / ALIYUN / DEBUG"
            [ngModel]="form().code"
            (ngModelChange)="patchForm('code', $event)"
          />
        </t-form-item>
        <t-form-item label="API Key" name="apiKey">
          <t-input
            name="apiKey"
            placeholder="短信服务商账号"
            [ngModel]="form().apiKey"
            (ngModelChange)="patchForm('apiKey', $event)"
          />
        </t-form-item>
        <t-form-item label="API Secret" name="apiSecret">
          <t-input
            name="apiSecret"
            placeholder="短信服务商密钥"
            [ngModel]="form().apiSecret"
            (ngModelChange)="patchForm('apiSecret', $event)"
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
      header="删除短信渠道"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除短信渠道「{{ pendingDelete()?.signature }}」吗？渠道下的短信模板需先清理。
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
export class SmsChannelListComponent extends CrudPage<SmsChannelRow, SmsChannelForm> {
  protected readonly pageUrl = '/admin-api/system/sms-channel/page';
  protected readonly entityName = '渠道';

  readonly querySignature = signal('');
  readonly queryCode = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'signature', title: '短信签名', width: 160 },
    { colKey: 'code', title: '渠道编码', width: 160 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 240, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 140, fixed: 'right' },
  ];

  override emptyForm(): SmsChannelForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      signature: this.querySignature().trim(),
      code: this.queryCode().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(channel: SmsChannelRow): SmsChannelForm {
    return {
      signature: channel.signature,
      code: channel.code,
      status: channel.status,
      apiKey: channel.apiKey ?? '',
      apiSecret: channel.apiSecret ?? '',
      remark: channel.remark ?? '',
    };
  }

  protected override toPayload(form: SmsChannelForm): Record<string, unknown> {
    return {
      signature: form.signature.trim(),
      code: form.code.trim(),
      status: form.status,
      apiKey: form.apiKey.trim(),
      apiSecret: form.apiSecret.trim(),
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: SmsChannelForm): string | null {
    if (!form.signature.trim() || !form.code.trim()) {
      return '短信签名和渠道编码不能为空';
    }
    if (!form.apiKey.trim() || !form.apiSecret.trim()) {
      return 'API Key 与 API Secret 不能为空';
    }
    return null;
  }

  protected override resetQuery(): void {
    this.querySignature.set('');
    this.queryCode.set('');
    this.queryStatus.set(null);
  }
}
