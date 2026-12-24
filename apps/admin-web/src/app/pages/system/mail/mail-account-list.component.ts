import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TMessageService,
  TSwitch,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type {
  SwitchValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, MailAccountRow, PageResult } from '../../../core/models';

interface MailAccountForm {
  mail: string;
  username: string;
  password: string;
  host: string;
  port: number | null;
  sslEnable: boolean;
}

const EMPTY_FORM: MailAccountForm = {
  mail: '',
  username: '',
  password: '',
  host: '',
  port: 465,
  sslEnable: true,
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
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          maxHeight="calc(100vh - 400px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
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
      [width]="640"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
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
            (valueChange)="onSslChange($event)"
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
  `,
})
export class MailAccountListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<MailAccountRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryMail = signal('');

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<MailAccountRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<MailAccountForm>({ ...EMPTY_FORM });

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'mail', title: '邮箱', width: 220 },
    { colKey: 'username', title: '用户名', width: 200 },
    { colKey: 'host', title: 'SMTP 主机', width: 180 },
    { colKey: 'port', title: '端口', width: 90 },
    { colKey: 'sslEnable', title: '加密', width: 100 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 140, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<MailAccountRow>>>(
          '/admin-api/system/mail-account/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              mail: this.queryMail().trim(),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载邮箱账号失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryMail.set('');
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  async edit(row: MailAccountRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<MailAccountRow>>('/admin-api/system/mail-account/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取账号失败');
      const account = result.data;
      this.editingId.set(account.id);
      this.form.set({
        mail: account.mail,
        username: account.username,
        password: account.password ?? '',
        host: account.host,
        port: account.port,
        sslEnable: account.sslEnable,
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取账号失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.mail.trim() || !form.username.trim() || !form.host.trim()) {
      this.message.warning('邮箱、用户名、SMTP 主机不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        mail: form.mail.trim(),
        username: form.username.trim(),
        password: form.password,
        host: form.host.trim(),
        port: form.port ?? 465,
        sslEnable: form.sslEnable,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/mail-account/update'
            : '/admin-api/system/mail-account/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新账号' : '已新增账号');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: MailAccountRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/mail-account/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除账号');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.rows().length === 1 && this.pageNo() > 1) {
        this.pageNo.update((n) => n - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  onPortChange(value: string | number): void {
    const port = Number(value);
    this.patchForm('port', Number.isFinite(port) && port > 0 ? port : null);
  }

  onSslChange(value: SwitchValue): void {
    this.patchForm('sslEnable', value === true);
  }

  patchForm<K extends keyof MailAccountForm>(key: K, value: MailAccountForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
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
