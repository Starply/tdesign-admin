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

import { ApiResult, OAuth2ClientRow, PageResult } from '../../../core/models';

interface OAuth2ClientForm {
  name: string;
  clientId: string;
  secret: string;
  status: number;
  description: string;
  accessTokenValiditySeconds: number | null;
  refreshTokenValiditySeconds: number | null;
  redirectUrisText: string;
  grantTypes: string[];
  scopesText: string;
}

const EMPTY_FORM: OAuth2ClientForm = {
  name: '',
  clientId: '',
  secret: '',
  status: 0,
  description: '',
  accessTokenValiditySeconds: 1800,
  refreshTokenValiditySeconds: 2592000,
  redirectUrisText: '',
  grantTypes: ['authorization_code', 'refresh_token'],
  scopesText: '',
};

@Component({
  selector: 'app-oauth2-client-list',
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
          <h2 class="page-title">应用管理</h2>
          <p class="page-subtitle">
            真实后端 /system/oauth2-client 接口，维护 OAuth 2.0 客户端应用与授权配置。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增应用</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="应用名"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="客户端编号"
            [ngModel]="queryClientId()"
            (ngModelChange)="queryClientId.set($event)"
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
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '开启' : '禁用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="scopes" let-row>
            {{ listText(row.scopes) }}
          </ng-template>
          <ng-template tTableCell="accessTokenValiditySeconds" let-row>
            {{ row.accessTokenValiditySeconds }} 秒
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
      [header]="editingId() ? '编辑应用' : '新增应用'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="130">
        <t-form-item label="应用名" name="name">
          <t-input
            name="name"
            placeholder="请输入应用名"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="客户端编号" name="clientId">
          <t-input
            name="clientId"
            placeholder="如 yudao-sso-demo"
            [ngModel]="form().clientId"
            (ngModelChange)="patchForm('clientId', $event)"
          />
        </t-form-item>
        <t-form-item label="客户端密钥" name="secret">
          <t-input
            name="secret"
            placeholder="请输入客户端密钥"
            [ngModel]="form().secret"
            (ngModelChange)="patchForm('secret', $event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="onFormStatusChange($event)"
          />
        </t-form-item>
        <t-form-item label="授权类型" name="grantTypes">
          <t-select
            multiple
            placeholder="请选择授权类型"
            [options]="grantTypeOptions"
            [value]="form().grantTypes"
            (valueChange)="onGrantTypesChange($event)"
          />
        </t-form-item>
        <t-form-item label="回调地址" name="redirectUris">
          <t-textarea
            name="redirectUris"
            placeholder="每行一个回调地址"
            [ngModel]="form().redirectUrisText"
            (ngModelChange)="patchForm('redirectUrisText', $event)"
          />
        </t-form-item>
        <t-form-item label="授权范围" name="scopes">
          <t-input
            name="scopes"
            placeholder="多个用英文逗号分隔，如 user.read,user.write"
            [ngModel]="form().scopesText"
            (ngModelChange)="patchForm('scopesText', $event)"
          />
        </t-form-item>
        <t-form-item label="访问令牌有效期" name="accessTokenValiditySeconds">
          <t-input
            name="accessTokenValiditySeconds"
            type="number"
            placeholder="单位秒，如 1800"
            [ngModel]="form().accessTokenValiditySeconds"
            (ngModelChange)="onAccessTokenChange($event)"
          />
        </t-form-item>
        <t-form-item label="刷新令牌有效期" name="refreshTokenValiditySeconds">
          <t-input
            name="refreshTokenValiditySeconds"
            type="number"
            placeholder="单位秒，如 2592000"
            [ngModel]="form().refreshTokenValiditySeconds"
            (ngModelChange)="onRefreshTokenChange($event)"
          />
        </t-form-item>
        <t-form-item label="描述" name="description">
          <t-textarea
            name="description"
            placeholder="请输入应用描述"
            [ngModel]="form().description"
            (ngModelChange)="patchForm('description', $event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除应用"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除应用「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
})
export class OAuth2ClientListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<OAuth2ClientRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryClientId = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<OAuth2ClientRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<OAuth2ClientForm>({ ...EMPTY_FORM, grantTypes: [...EMPTY_FORM.grantTypes] });

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly grantTypeOptions = [
    { label: '授权码模式', value: 'authorization_code' },
    { label: '密码模式', value: 'password' },
    { label: '刷新令牌', value: 'refresh_token' },
    { label: '客户端模式', value: 'client_credentials' },
    { label: '简化模式', value: 'implicit' },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '应用名', width: 220, ellipsis: true },
    { colKey: 'clientId', title: '客户端编号', width: 220, ellipsis: true },
    { colKey: 'scopes', title: '授权范围', width: 200, ellipsis: true },
    { colKey: 'accessTokenValiditySeconds', title: '令牌有效期', width: 120 },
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
        this.http.get<ApiResult<PageResult<OAuth2ClientRow>>>(
          '/admin-api/system/oauth2-client/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              name: this.queryName().trim(),
              clientId: this.queryClientId().trim(),
              ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载应用失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryName.set('');
    this.queryClientId.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  listText(list?: string[]): string {
    return list?.length ? list.join(', ') : '-';
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onGrantTypesChange(value: SelectSingleValue | SelectMultipleValue): void {
    const list = Array.isArray(value) ? value : [value];
    this.patchForm(
      'grantTypes',
      list.filter((item) => item != null && item !== '').map((item) => String(item)),
    );
  }

  onAccessTokenChange(value: string | number): void {
    const seconds = Number(value);
    this.patchForm(
      'accessTokenValiditySeconds',
      Number.isFinite(seconds) && seconds > 0 ? seconds : null,
    );
  }

  onRefreshTokenChange(value: string | number): void {
    const seconds = Number(value);
    this.patchForm(
      'refreshTokenValiditySeconds',
      Number.isFinite(seconds) && seconds > 0 ? seconds : null,
    );
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM, grantTypes: [...EMPTY_FORM.grantTypes] });
    this.dialogVisible.set(true);
  }

  async edit(row: OAuth2ClientRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<OAuth2ClientRow>>('/admin-api/system/oauth2-client/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取应用失败');
      const client = result.data;
      this.editingId.set(client.id);
      this.form.set({
        name: client.name,
        clientId: client.clientId,
        secret: client.secret,
        status: client.status,
        description: client.description ?? '',
        accessTokenValiditySeconds: client.accessTokenValiditySeconds,
        refreshTokenValiditySeconds: client.refreshTokenValiditySeconds,
        redirectUrisText: (client.redirectUris ?? []).join('\n'),
        grantTypes: [...(client.authorizedGrantTypes ?? [])],
        scopesText: (client.scopes ?? []).join(','),
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取应用失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim() || !form.clientId.trim()) {
      this.message.warning('应用名和客户端编号不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        name: form.name.trim(),
        clientId: form.clientId.trim(),
        secret: form.secret.trim(),
        status: form.status,
        description: form.description.trim() || undefined,
        accessTokenValiditySeconds: form.accessTokenValiditySeconds ?? 1800,
        refreshTokenValiditySeconds: form.refreshTokenValiditySeconds ?? 2592000,
        redirectUris: form.redirectUrisText
          .split('\n')
          .map((item) => item.trim())
          .filter(Boolean),
        authorizedGrantTypes: form.grantTypes,
        scopes: form.scopesText
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/oauth2-client/update'
            : '/admin-api/system/oauth2-client/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新应用' : '已新增应用');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: OAuth2ClientRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/oauth2-client/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除应用');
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

  patchForm<K extends keyof OAuth2ClientForm>(
    key: K,
    value: OAuth2ClientForm[K],
  ): void {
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
