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
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, SmsTemplateRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface ChannelOption {
  id: number;
  signature: string;
  code: string;
}

interface SmsTemplateForm {
  channelId: number | null;
  code: string;
  name: string;
  type: number;
  content: string;
  paramsText: string;
  apiTemplateId: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: SmsTemplateForm = {
  channelId: null,
  code: '',
  name: '',
  type: 1,
  content: '',
  paramsText: '',
  apiTemplateId: '',
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-sms-template-list',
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
          <h2 class="page-title">短信模板</h2>
          <p class="page-subtitle">维护验证码、通知、营销类短信模板，支持测试发送。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增模板</t-button>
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
          <t-select
            style="width: 130px;"
            placeholder="类型"
            clearable
            [options]="typeOptions"
            [value]="queryType()"
            (valueChange)="queryType.set(asNumber($event))"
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
          <ng-template tTableCell="type" let-row>
            {{ typeLabel(row.type) }}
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
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="primary" (click)="openSend(row)">测试</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑短信模板' : '新增短信模板'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="110">
        <t-form-item label="短信渠道" name="channelId">
          <t-select
            placeholder="请选择短信渠道"
            [options]="channelOptions()"
            [value]="form().channelId"
            (valueChange)="patchForm('channelId', asNumber($event))"
          />
        </t-form-item>
        <t-form-item label="模板编码" name="code">
          <t-input
            name="code"
            placeholder="如 user-sms-register"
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
        <t-form-item label="模板类型" name="type">
          <t-select
            [options]="typeOptions"
            [value]="form().type"
            (valueChange)="patchForm('type', asNumber($event) ?? 1)"
          />
        </t-form-item>
        <t-form-item label="模板内容" name="content">
          <t-textarea
            name="content"
            placeholder="如：您的验证码是{code}"
            [ngModel]="form().content"
            (ngModelChange)="patchForm('content', $event)"
          />
        </t-form-item>
        <t-form-item label="参数" name="params">
          <t-input
            name="params"
            placeholder="多个参数用英文逗号分隔，如 code,time"
            [ngModel]="form().paramsText"
            (ngModelChange)="patchForm('paramsText', $event)"
          />
        </t-form-item>
        <t-form-item label="API 模板编号" name="apiTemplateId">
          <t-input
            name="apiTemplateId"
            placeholder="短信服务商侧的模板编号"
            [ngModel]="form().apiTemplateId"
            (ngModelChange)="patchForm('apiTemplateId', $event)"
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
      header="删除短信模板"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除短信模板「{{ pendingDelete()?.name }}」吗？
    </t-dialog>

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />

    <t-dialog
      [visible]="sendVisible()"
      header="测试发送"
      [confirmBtn]="'发送'"
      [confirmLoading]="sendSaving()"
      (visibleChange)="sendVisible.set($event)"
      (confirm)="submitSend()"
    >
      <t-form [labelWidth]="120">
        <t-form-item label="模板内容">
          <t-textarea [ngModel]="sendTemplate()?.content ?? ''" [readonly]="true" />
        </t-form-item>
        <t-form-item label="手机号">
          <t-input
            placeholder="请输入手机号"
            [ngModel]="sendMobile()"
            (ngModelChange)="sendMobile.set($event)"
          />
        </t-form-item>
        @for (param of sendTemplate()?.params ?? []; track param) {
          <t-form-item [label]="'参数 {' + param + '}'">
            <t-input
              [placeholder]="'请输入 ' + param + ' 参数'"
              [ngModel]="sendParams()[param] ?? ''"
              (ngModelChange)="setSendParam(param, $event)"
            />
          </t-form-item>
        }
      </t-form>
    </t-dialog>
  `,
})
export class SmsTemplateListComponent extends CrudPage<SmsTemplateRow, SmsTemplateForm> {
  protected readonly pageUrl = '/admin-api/system/sms-template/page';
  protected readonly entityName = '模板';

  readonly queryCode = signal('');
  readonly queryName = signal('');
  readonly queryType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly channelOptions = signal<{ label: string; value: number }[]>([]);

  readonly sendVisible = signal(false);
  readonly sendSaving = signal(false);
  readonly sendTemplate = signal<SmsTemplateRow | null>(null);
  readonly sendMobile = signal('');
  readonly sendParams = signal<Record<string, string>>({});

  readonly typeOptions = [
    { label: '验证码', value: 1 },
    { label: '通知', value: 2 },
    { label: '营销', value: 3 },
  ];

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'code', title: '模板编码', width: 190 },
    { colKey: 'name', title: '模板名称', width: 180 },
    { colKey: 'type', title: '类型', width: 90 },
    { colKey: 'channelCode', title: '渠道编码', width: 150 },
    { colKey: 'apiTemplateId', title: 'API 模板编号', width: 140 },
    { colKey: 'status', title: '状态', width: 80 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 180, fixed: 'right' },
  ];

  override emptyForm(): SmsTemplateForm {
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

  toForm(template: SmsTemplateRow): SmsTemplateForm {
    return {
      channelId: template.channelId,
      code: template.code,
      name: template.name,
      type: template.type,
      content: template.content,
      paramsText: (template.params ?? []).join(','),
      apiTemplateId: template.apiTemplateId ?? '',
      status: template.status,
      remark: template.remark ?? '',
    };
  }

  protected override toPayload(form: SmsTemplateForm): Record<string, unknown> {
    const params = form.paramsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return {
      channelId: form.channelId,
      code: form.code.trim(),
      name: form.name.trim(),
      type: form.type,
      content: form.content.trim(),
      params,
      apiTemplateId: form.apiTemplateId.trim() || undefined,
      status: form.status,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: SmsTemplateForm): string | null {
    if (!form.channelId) return '请选择短信渠道';
    if (!form.code.trim() || !form.name.trim() || !form.content.trim()) {
      return '模板编码、名称、内容不能为空';
    }
    return null;
  }

  protected override resetQuery(): void {
    this.queryCode.set('');
    this.queryName.set('');
    this.queryType.set(null);
    this.queryStatus.set(null);
  }

  typeLabel(type: number): string {
    return this.typeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }

  override openCreate(): void {
    void this.ensureChannels().then(() => super.openCreate());
  }

  override async edit(row: SmsTemplateRow): Promise<void> {
    await this.ensureChannels();
    await super.edit(row);
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/system/sms-template/export-excel', '短信模板列表.xlsx');
  }

  async openSend(row: SmsTemplateRow): Promise<void> {
    this.sendTemplate.set(null);
    this.sendMobile.set('');
    this.sendParams.set({});
    this.sendVisible.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<SmsTemplateRow>>('/admin-api/system/sms-template/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取模板失败');
      this.sendTemplate.set(result.data);
      this.sendParams.set(
        Object.fromEntries((result.data.params ?? []).map((param) => [param, ''])),
      );
    } catch (error) {
      this.sendVisible.set(false);
      this.message.error(this.errorText(error, '获取模板失败'));
    }
  }

  setSendParam(param: string, value: string): void {
    this.sendParams.update((params) => ({ ...params, [param]: value }));
  }

  async submitSend(): Promise<void> {
    const template = this.sendTemplate();
    if (!template) return;
    const mobile = this.sendMobile().trim();
    if (!mobile) {
      this.message.warning('请输入手机号');
      return;
    }
    const params = this.sendParams();
    const missing = (template.params ?? []).find((param) => !params[param]?.trim());
    if (missing) {
      this.message.warning(`请填写参数 ${missing}`);
      return;
    }
    this.sendSaving.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<number>>('/admin-api/system/sms-template/send-sms', {
          mobile,
          templateCode: template.code,
          templateParams: params,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '发送失败');
      this.message.success(
        result.data ? `提交发送成功！发送结果见发送日志编号：${result.data}` : '提交发送成功',
      );
      this.sendVisible.set(false);
    } catch (error) {
      this.message.error(this.errorText(error, '发送失败'));
    } finally {
      this.sendSaving.set(false);
    }
  }

  private async ensureChannels(): Promise<void> {
    if (this.channelOptions().length) return;
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<ChannelOption[]>>(
          '/admin-api/system/sms-channel/simple-list',
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载渠道失败');
      this.channelOptions.set(
        (result.data ?? []).map((item) => ({
          label: `${item.signature}（${item.code}）`,
          value: item.id,
        })),
      );
    } catch (error) {
      this.message.error(this.errorText(error, '加载渠道失败'));
    }
  }
}
