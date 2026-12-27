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
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, MailTemplateRow, PageResult } from '../../../core/models';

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
    TTextarea,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">邮件模版</h2>
          <p class="page-subtitle">
            真实后端 /system/mail-template 接口，维护邮件标题、正文与参数占位符。
          </p>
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
            (valueChange)="onQueryStatusChange($event)"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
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
            (valueChange)="onAccountChange($event)"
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
            (valueChange)="onFormStatusChange($event)"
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
  `,
})
export class MailTemplateListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<MailTemplateRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryCode = signal('');
  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly accountOptions = signal<{ label: string; value: number }[]>([]);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<MailTemplateRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<MailTemplateForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'code', title: '模板编码', width: 160 },
    { colKey: 'name', title: '模板名称', width: 180 },
    { colKey: 'accountId', title: '发送账号', width: 220 },
    { colKey: 'title', title: '邮件标题', width: 220, ellipsis: true },
    { colKey: 'status', title: '状态', width: 90 },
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
        this.http.get<ApiResult<PageResult<MailTemplateRow>>>(
          '/admin-api/system/mail-template/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              code: this.queryCode().trim(),
              name: this.queryName().trim(),
              ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
      void this.ensureAccounts();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载邮件模版失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryCode.set('');
    this.queryName.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  accountLabel(accountId?: number): string {
    return (
      this.accountOptions().find((item) => item.value === accountId)?.label ?? '-'
    );
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onAccountChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('accountId', single == null || single === '' ? null : Number(single));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  async openCreate(): Promise<void> {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    await this.ensureAccounts();
    this.dialogVisible.set(true);
  }

  async edit(row: MailTemplateRow): Promise<void> {
    try {
      const [result] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<MailTemplateRow>>('/admin-api/system/mail-template/get', {
            params: { id: row.id },
          }),
        ),
        this.ensureAccounts(),
      ]);
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取模版失败');
      const template = result.data;
      this.editingId.set(template.id);
      this.form.set({
        accountId: template.accountId,
        name: template.name,
        code: template.code,
        nickname: template.nickname ?? '',
        title: template.title ?? '',
        content: template.content ?? '',
        paramsText: (template.params ?? []).join(','),
        status: template.status,
        remark: template.remark ?? '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取模版失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.accountId) {
      this.message.warning('请选择邮箱账号');
      return;
    }
    if (!form.code.trim() || !form.name.trim()) {
      this.message.warning('模板编码和名称不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const params = form.paramsText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const body = {
        id: this.editingId() ?? undefined,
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
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/mail-template/update'
            : '/admin-api/system/mail-template/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新模版' : '已新增模版');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: MailTemplateRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/mail-template/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除模版');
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

  patchForm<K extends keyof MailTemplateForm>(key: K, value: MailTemplateForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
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
      this.message.error(error instanceof Error ? error.message : '加载账号失败');
    }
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
