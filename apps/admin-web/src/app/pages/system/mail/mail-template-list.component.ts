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
  TTagInput,
  TTextarea,
} from '@tdesign-ng/components';
import type { TableColumn, TagInputValue } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, MailTemplateRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface AccountOption {
  id: number;
  mail: string;
}

interface MailTemplateForm {
  accountId: number | null;
  name: string;
  code: string;
  nickname: string;
  title: string;
  content: string;
  paramsText: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: MailTemplateForm = {
  accountId: null,
  name: '',
  code: '',
  nickname: '',
  title: '',
  content: '',
  paramsText: '',
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-mail-template-list',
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
    TTagInput,
    TTextarea,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">邮件模版</h2>
          <p class="page-subtitle">维护邮件标题、正文与参数占位符，支持测试发送。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增模版</t-button>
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
          <ng-template tTableCell="accountId" let-row>
            {{ accountLabel(row.accountId) }}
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
      [header]="editingId() ? '编辑邮件模版' : '新增邮件模版'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="100">
        <t-form-item label="邮箱账号" name="accountId">
          <t-select
            placeholder="请选择发送账号"
            [options]="accountOptions()"
            [value]="form().accountId"
            (valueChange)="patchForm('accountId', asNumber($event))"
          />
        </t-form-item>
        <t-form-item label="模板编码" name="code">
          <t-input
            name="code"
            placeholder="如 test_01"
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
        <t-form-item label="发件人名称" name="nickname">
          <t-input
            name="nickname"
            placeholder="展示给收件人的名称"
            [ngModel]="form().nickname"
            (ngModelChange)="patchForm('nickname', $event)"
          />
        </t-form-item>
        <t-form-item label="邮件标题" name="title">
          <t-input
            name="title"
            placeholder="支持 {key} 占位符"
            [ngModel]="form().title"
            (ngModelChange)="patchForm('title', $event)"
          />
        </t-form-item>
        <t-form-item label="邮件正文" name="content">
          <t-textarea
            name="content"
            placeholder="支持 HTML 与 {key} 占位符"
            [ngModel]="form().content"
            (ngModelChange)="patchForm('content', $event)"
          />
        </t-form-item>
        <t-form-item label="参数" name="params">
          <t-input
            name="params"
            placeholder="多个参数用英文逗号分隔，如 key01,key02"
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
      header="删除邮件模版"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除邮件模版「{{ pendingDelete()?.name }}」吗？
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
      header="测试"
      [confirmBtn]="'发送'"
      [confirmLoading]="sendSaving()"
      [width]="720"
      (visibleChange)="sendVisible.set($event)"
      (confirm)="submitSend()"
    >
      <t-form [labelWidth]="120">
        <t-form-item label="模板内容">
          <t-textarea [ngModel]="sendTemplate()?.content ?? ''" [readonly]="true" />
        </t-form-item>
        <t-form-item label="收件邮箱">
          <t-tag-input
            placeholder="请输入收件邮箱，多个邮箱用回车分隔"
            [value]="toMails()"
            (valueChange)="onMailsChange('to', $event)"
          />
        </t-form-item>
        <t-form-item label="抄送邮箱">
          <t-tag-input
            placeholder="请输入抄送邮箱，多个邮箱用回车分隔"
            [value]="ccMails()"
            (valueChange)="onMailsChange('cc', $event)"
          />
        </t-form-item>
        <t-form-item label="密送邮箱">
          <t-tag-input
            placeholder="请输入密送邮箱，多个邮箱用回车分隔"
            [value]="bccMails()"
            (valueChange)="onMailsChange('bcc', $event)"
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
export class MailTemplateListComponent extends CrudPage<MailTemplateRow, MailTemplateForm> {
  protected readonly pageUrl = '/admin-api/system/mail-template/page';
  protected readonly entityName = '模版';

  readonly queryCode = signal('');
  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);
  readonly accountOptions = signal<{ label: string; value: number }[]>([]);

  readonly sendVisible = signal(false);
  readonly sendSaving = signal(false);
  readonly sendTemplate = signal<MailTemplateRow | null>(null);
  readonly toMails = signal<string[]>([]);
  readonly ccMails = signal<string[]>([]);
  readonly bccMails = signal<string[]>([]);
  readonly sendParams = signal<Record<string, string>>({});

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'code', title: '模板编码', width: 150 },
    { colKey: 'name', title: '模板名称', width: 170 },
    { colKey: 'accountId', title: '发送账号', width: 210 },
    { colKey: 'title', title: '邮件标题', width: 200, ellipsis: true },
    { colKey: 'status', title: '状态', width: 80 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 180, fixed: 'right' },
  ];

  override emptyForm(): MailTemplateForm {
    return { ...EMPTY_FORM };
  }

  protected override initExtra(): void {
    void this.ensureAccounts();
  }

  protected override queryParams() {
    return {
      code: this.queryCode().trim(),
      name: this.queryName().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(template: MailTemplateRow): MailTemplateForm {
    return {
      accountId: template.accountId,
      name: template.name,
      code: template.code,
      nickname: template.nickname ?? '',
      title: template.title ?? '',
      content: template.content ?? '',
      paramsText: (template.params ?? []).join(','),
      status: template.status,
      remark: template.remark ?? '',
    };
  }

  protected override toPayload(form: MailTemplateForm): Record<string, unknown> {
    const params = form.paramsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return {
      accountId: form.accountId,
      code: form.code.trim(),
      name: form.name.trim(),
      nickname: form.nickname.trim() || undefined,
      title: form.title.trim(),
      content: form.content,
      params,
      status: form.status,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: MailTemplateForm): string | null {
    if (!form.accountId) return '请选择邮箱账号';
    if (!form.code.trim() || !form.name.trim()) return '模板编码和名称不能为空';
    return null;
  }

  protected override resetQuery(): void {
    this.queryCode.set('');
    this.queryName.set('');
    this.queryStatus.set(null);
  }

  accountLabel(accountId?: number): string {
    return (
      this.accountOptions().find((item) => item.value === accountId)?.label ?? '-'
    );
  }

  override openCreate(): void {
    void this.ensureAccounts().then(() => super.openCreate());
  }

  override async edit(row: MailTemplateRow): Promise<void> {
    await this.ensureAccounts();
    await super.edit(row);
  }

  async openSend(row: MailTemplateRow): Promise<void> {
    this.sendTemplate.set(null);
    this.toMails.set([]);
    this.ccMails.set([]);
    this.bccMails.set([]);
    this.sendParams.set({});
    this.sendVisible.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<MailTemplateRow>>('/admin-api/system/mail-template/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取模版失败');
      this.sendTemplate.set(result.data);
      this.sendParams.set(
        Object.fromEntries((result.data.params ?? []).map((param) => [param, ''])),
      );
    } catch (error) {
      this.sendVisible.set(false);
      this.message.error(this.errorText(error, '获取模版失败'));
    }
  }

  onMailsChange(kind: 'to' | 'cc' | 'bcc', value: TagInputValue): void {
    const mails = value.map(String).map((mail) => mail.trim()).filter(Boolean);
    if (kind === 'to') this.toMails.set(mails);
    else if (kind === 'cc') this.ccMails.set(mails);
    else this.bccMails.set(mails);
  }

  setSendParam(param: string, value: string): void {
    this.sendParams.update((params) => ({ ...params, [param]: value }));
  }

  async submitSend(): Promise<void> {
    const template = this.sendTemplate();
    if (!template) return;
    if (!this.toMails().length) {
      this.message.warning('请输入收件邮箱');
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
        this.http.post<ApiResult<number>>('/admin-api/system/mail-template/send-mail', {
          toMails: this.toMails(),
          ccMails: this.ccMails(),
          bccMails: this.bccMails(),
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

  private async ensureAccounts(): Promise<void> {
    if (this.accountOptions().length) return;
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<AccountOption[]>>(
          '/admin-api/system/mail-account/simple-list',
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载账号失败');
      this.accountOptions.set(
        (result.data ?? []).map((item) => ({ label: item.mail, value: item.id })),
      );
    } catch (error) {
      this.message.error(this.errorText(error, '加载账号失败'));
    }
  }
}
