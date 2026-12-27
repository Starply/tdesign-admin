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
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, PageResult, SocialClientRow } from '../../../core/models';

interface SocialClientForm {
  name: string;
  socialType: number;
  userType: number;
  clientId: string;
  clientSecret: string;
  agentId: string;
  status: number;
}

const EMPTY_FORM: SocialClientForm = {
  name: '',
  socialType: 34,
  userType: 1,
  clientId: '',
  clientSecret: '',
  agentId: '',
  status: 0,
};

@Component({
  selector: 'app-social-client-list',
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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">三方应用</h2>
          <p class="page-subtitle">
            真实后端 /system/social-client 接口，维护微信、钉钉、GitHub 等社交平台的应用配置。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增应用</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="应用名"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 160px;"
            placeholder="社交平台"
            clearable
            [options]="socialTypeOptions"
            [value]="querySocialType()"
            (valueChange)="onQuerySocialTypeChange($event)"
          />
          <t-select
            style="width: 140px;"
            placeholder="用户类型"
            clearable
            [options]="userTypeOptions"
            [value]="queryUserType()"
            (valueChange)="onQueryUserTypeChange($event)"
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
          <ng-template tTableCell="socialType" let-row>
            {{ socialTypeLabel(row.socialType) }}
          </ng-template>
          <ng-template tTableCell="userType" let-row>
            {{ userTypeLabel(row.userType) }}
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
      [header]="editingId() ? '编辑三方应用' : '新增三方应用'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="100">
        <t-form-item label="应用名" name="name">
          <t-input
            name="name"
            placeholder="请输入应用名"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="社交平台" name="socialType">
          <t-select
            [options]="socialTypeOptions"
            [value]="form().socialType"
            (valueChange)="onFormSocialTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="用户类型" name="userType">
          <t-select
            [options]="userTypeOptions"
            [value]="form().userType"
            (valueChange)="onFormUserTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="客户端编号" name="clientId">
          <t-input
            name="clientId"
            placeholder="社交平台分配的 Client ID"
            [ngModel]="form().clientId"
            (ngModelChange)="patchForm('clientId', $event)"
          />
        </t-form-item>
        <t-form-item label="客户端密钥" name="clientSecret">
          <t-input
            name="clientSecret"
            placeholder="社交平台分配的 Client Secret"
            [ngModel]="form().clientSecret"
            (ngModelChange)="patchForm('clientSecret', $event)"
          />
        </t-form-item>
        <t-form-item label="AgentId" name="agentId">
          <t-input
            name="agentId"
            placeholder="企业微信等平台需要"
            [ngModel]="form().agentId"
            (ngModelChange)="patchForm('agentId', $event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="onFormStatusChange($event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除三方应用"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除三方应用「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
})
export class SocialClientListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<SocialClientRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly querySocialType = signal<number | null>(null);
  readonly queryUserType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<SocialClientRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<SocialClientForm>({ ...EMPTY_FORM });

  readonly socialTypeOptions = [
    { label: '微信小程序', value: 10 },
    { label: '微信公众号', value: 11 },
    { label: '企业微信', value: 20 },
    { label: '钉钉', value: 21 },
    { label: '微信开放平台', value: 22 },
    { label: 'QQ', value: 23 },
    { label: '支付宝', value: 24 },
    { label: 'GitHub', value: 25 },
    { label: 'Gitee', value: 26 },
    { label: 'GitLab', value: 27 },
    { label: '飞书', value: 28 },
  ];

  readonly userTypeOptions = [
    { label: '会员', value: 1 },
    { label: '管理员', value: 2 },
  ];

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
    { colKey: 'name', title: '应用名', width: 220, ellipsis: true },
    { colKey: 'socialType', title: '社交平台', width: 140 },
    { colKey: 'userType', title: '用户类型', width: 110 },
    { colKey: 'clientId', title: '客户端编号', width: 220, ellipsis: true },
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
        this.http.get<ApiResult<PageResult<SocialClientRow>>>(
          '/admin-api/system/social-client/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              name: this.queryName().trim(),
              ...(this.querySocialType() == null
                ? {}
                : { socialType: this.querySocialType()! }),
              ...(this.queryUserType() == null
                ? {}
                : { userType: this.queryUserType()! }),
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
      this.message.error(error instanceof Error ? error.message : '加载三方应用失败');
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
    this.querySocialType.set(null);
    this.queryUserType.set(null);
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  socialTypeLabel(type?: number): string {
    return this.socialTypeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }

  userTypeLabel(type?: number): string {
    return this.userTypeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }

  onQuerySocialTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.querySocialType.set(this.toNumberOrNull(value));
  }

  onQueryUserTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.queryUserType.set(this.toNumberOrNull(value));
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.queryStatus.set(this.toNumberOrNull(value));
  }

  onFormSocialTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.patchForm('socialType', Number(this.toNumberOrNull(value) ?? 10));
  }

  onFormUserTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.patchForm('userType', Number(this.toNumberOrNull(value) ?? 1));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.patchForm('status', Number(this.toNumberOrNull(value) ?? 0));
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

  async edit(row: SocialClientRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<SocialClientRow>>('/admin-api/system/social-client/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取应用失败');
      const client = result.data;
      this.editingId.set(client.id);
      this.form.set({
        name: client.name,
        socialType: client.socialType,
        userType: client.userType,
        clientId: client.clientId,
        clientSecret: client.clientSecret,
        agentId: client.agentId ?? '',
        status: client.status,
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
        socialType: form.socialType,
        userType: form.userType,
        clientId: form.clientId.trim(),
        clientSecret: form.clientSecret.trim(),
        agentId: form.agentId.trim() || undefined,
        status: form.status,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/social-client/update'
            : '/admin-api/system/social-client/create',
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

  askDelete(row: SocialClientRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/social-client/delete', {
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

  patchForm<K extends keyof SocialClientForm>(key: K, value: SocialClientForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  private toNumberOrNull(value: SelectSingleValue | SelectMultipleValue): number | null {
    const single = Array.isArray(value) ? value[0] : value;
    return single == null || single === '' ? null : Number(single);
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
