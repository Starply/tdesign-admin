import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TSwitch,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { MailAccountRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface MailAccountForm {
  mail: string;
  username: string;
  password: string;
  host: string;
  port: number | null;
  sslEnable: boolean;
  starttlsEnable: boolean;
  timeout: number | null;
}

const EMPTY_FORM: MailAccountForm = {
  mail: '',
  username: '',
  password: '',
  host: '',
  port: 465,
  sslEnable: true,
  starttlsEnable: true,
  timeout: 10000,
};

@Component({
  selector: 'app-mail-account-list',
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
    TSwitch,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">邮箱账号</h2>
          <p class="page-subtitle">
            真实后端 /system/mail-account 接口，维护 SMTP 发件账号。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增账号</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 220px;"
            placeholder="邮箱"
            [ngModel]="queryMail()"
            (ngModelChange)="queryMail.set($event)"
            (enter)="search()"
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
          <ng-template tTableCell="sslEnable" let-row>
            <t-tag [theme]="row.sslEnable ? 'success' : 'default'" variant="light">
              {{ row.sslEnable ? 'SSL' : '明文' }}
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
      [header]="editingId() ? '编辑邮箱账号' : '新增邮箱账号'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="90">
        <t-form-item label="邮箱" name="mail">
          <t-input
            name="mail"
            placeholder="发件邮箱地址"
            [ngModel]="form().mail"
            (ngModelChange)="patchForm('mail', $event)"
          />
        </t-form-item>
        <t-form-item label="用户名" name="username">
          <t-input
            name="username"
            placeholder="SMTP 登录账号"
            [ngModel]="form().username"
            (ngModelChange)="patchForm('username', $event)"
          />
        </t-form-item>
        <t-form-item label="密码" name="password">
          <t-input
            name="password"
            placeholder="SMTP 登录密码/授权码"
            [ngModel]="form().password"
            (ngModelChange)="patchForm('password', $event)"
          />
        </t-form-item>
        <t-form-item label="SMTP 主机" name="host">
          <t-input
            name="host"
            placeholder="如 smtp.163.com"
            [ngModel]="form().host"
            (ngModelChange)="patchForm('host', $event)"
          />
        </t-form-item>
        <t-form-item label="端口" name="port">
          <t-input
            name="port"
            type="number"
            placeholder="如 465"
            [ngModel]="form().port"
            (ngModelChange)="onPortChange($event)"
          />
        </t-form-item>
        <t-form-item label="SSL" name="sslEnable">
          <t-switch
            [value]="form().sslEnable"
            (valueChange)="patchForm('sslEnable', $event === true)"
          />
        </t-form-item>
        <t-form-item label="STARTTLS" name="starttlsEnable">
          <t-switch
            [value]="form().starttlsEnable"
            (valueChange)="patchForm('starttlsEnable', $event === true)"
          />
        </t-form-item>
        <t-form-item label="超时(ms)" name="timeout">
          <t-input
            name="timeout"
            type="number"
            placeholder="如 10000"
            [ngModel]="form().timeout"
            (ngModelChange)="onTimeoutChange($event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除邮箱账号"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除邮箱账号「{{ pendingDelete()?.mail }}」吗？该账号下的邮件模板需先清理。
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
export class MailAccountListComponent extends CrudPage<MailAccountRow, MailAccountForm> {
  protected readonly pageUrl = '/admin-api/system/mail-account/page';
  protected readonly entityName = '账号';

  readonly queryMail = signal('');

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'mail', title: '邮箱', width: 220 },
    { colKey: 'username', title: '用户名', width: 200 },
    { colKey: 'host', title: 'SMTP 主机', width: 180 },
    { colKey: 'port', title: '端口', width: 90 },
    { colKey: 'sslEnable', title: '加密', width: 100 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 140, fixed: 'right' },
  ];

  override emptyForm(): MailAccountForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return { mail: this.queryMail().trim() };
  }

  toForm(account: MailAccountRow): MailAccountForm {
    return {
      mail: account.mail,
      username: account.username,
      password: account.password ?? '',
      host: account.host,
      port: account.port,
      sslEnable: account.sslEnable,
      starttlsEnable: account.starttlsEnable ?? true,
      timeout: account.timeout ?? 10000,
    };
  }

  protected override toPayload(form: MailAccountForm): Record<string, unknown> {
    return {
      mail: form.mail.trim(),
      username: form.username.trim(),
      password: form.password,
      host: form.host.trim(),
      port: form.port ?? 465,
      sslEnable: form.sslEnable,
      starttlsEnable: form.starttlsEnable,
      timeout: form.timeout ?? 10000,
    };
  }

  protected override validateForm(form: MailAccountForm): string | null {
    return form.mail.trim() && form.username.trim() && form.host.trim()
      ? null
      : '邮箱、用户名、SMTP 主机不能为空';
  }

  protected override resetQuery(): void {
    this.queryMail.set('');
  }

  onPortChange(value: string | number): void {
    const port = Number(value);
    this.patchForm('port', Number.isFinite(port) && port > 0 ? port : null);
  }

  onTimeoutChange(value: string | number): void {
    const timeout = Number(value);
    this.patchForm('timeout', Number.isFinite(timeout) && timeout > 0 ? timeout : null);
  }
}
