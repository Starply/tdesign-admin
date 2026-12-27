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

import {
  ApiResult,
  OptionRow,
  PageResult,
  TenantRow,
} from '../../../core/models';

interface TenantForm {
  name: string;
  contactName: string;
  contactMobile: string;
  packageId: number | null;
  accountCount: number;
  expireTime: string;
  status: number;
  websites: string;
  username: string;
  password: string;
}

const EMPTY_FORM: TenantForm = {
  name: '',
  contactName: '',
  contactMobile: '',
  packageId: null,
  accountCount: 10,
  expireTime: '',
  status: 0,
  websites: '',
  username: '',
  password: '',
};

@Component({
  selector: 'app-tenant-list',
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
          <h2 class="page-title">租户管理</h2>
          <p class="page-subtitle">真实后端 /system/tenant 接口，支持查询、新增、编辑、删除与状态切换。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增租户</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="租户名"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="联系人"
            [ngModel]="queryContactName()"
            (ngModelChange)="queryContactName.set($event)"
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
          [data]="tenants()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="packageId" let-row>
            {{ packageName(row.packageId) }}
          </ng-template>
          <ng-template tTableCell="expireTime" let-row>
            {{ row.expireTime | date: 'yyyy-MM-dd HH:mm' }}
          </ng-template>
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '正常' : '停用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="default" (click)="toggleStatus(row)">
              {{ row.status === 0 ? '停用' : '启用' }}
            </t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑租户' : '新增租户'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="100">
        <t-form-item label="租户名" name="name">
          <t-input
            name="name"
            placeholder="请输入租户名"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="联系人" name="contactName">
          <t-input
            name="contactName"
            placeholder="请输入联系人"
            [ngModel]="form().contactName"
            (ngModelChange)="patchForm('contactName', $event)"
          />
        </t-form-item>
        <t-form-item label="联系手机" name="contactMobile">
          <t-input
            name="contactMobile"
            placeholder="请输入手机号"
            [ngModel]="form().contactMobile"
            (ngModelChange)="patchForm('contactMobile', $event)"
          />
        </t-form-item>
        <t-form-item label="租户套餐" name="packageId">
          <t-select
            placeholder="请选择套餐"
            [options]="packageOptions()"
            [value]="form().packageId"
            (valueChange)="onPackageChange($event)"
          />
        </t-form-item>
        <t-form-item label="账号数量" name="accountCount">
          <t-input
            name="accountCount"
            type="number"
            [ngModel]="form().accountCount"
            (ngModelChange)="onAccountCountChange($event)"
          />
        </t-form-item>
        <t-form-item label="过期时间" name="expireTime">
          <input
            class="native-date"
            type="datetime-local"
            [value]="form().expireTime"
            (input)="onExpireTimeChange($event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="onFormStatusChange($event)"
          />
        </t-form-item>
        <t-form-item label="绑定域名" name="websites">
          <t-input
            name="websites"
            placeholder="多个域名用英文逗号分隔"
            [ngModel]="form().websites"
            (ngModelChange)="patchForm('websites', $event)"
          />
        </t-form-item>
        @if (!editingId()) {
          <t-form-item label="管理员账号" name="username">
            <t-input
              name="username"
              placeholder="4-30 位数字或字母"
              [ngModel]="form().username"
              (ngModelChange)="patchForm('username', $event)"
            />
          </t-form-item>
          <t-form-item label="管理员密码" name="password">
            <t-input
              name="password"
              type="password"
              placeholder="4-16 位"
              [ngModel]="form().password"
              (ngModelChange)="patchForm('password', $event)"
            />
          </t-form-item>
        }
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除租户"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除租户「{{ pendingDelete()?.name }}」吗？该操作不可恢复。
    </t-dialog>
  `,
  styles: [
    `
      .native-date {
        width: 100%;
        height: 32px;
        padding: 0 10px;
        border: 1px solid #dcdcdc;
        border-radius: 3px;
        font-size: 14px;
        outline: none;
      }

      .native-date:focus {
        border-color: #0052d9;
      }
    `,
  ],
})
export class TenantListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly tenants = signal<TenantRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryContactName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly packageOptions = signal<OptionRow[]>([]);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<TenantRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<TenantForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '租户名', width: 160 },
    { colKey: 'contactName', title: '联系人', width: 120 },
    { colKey: 'contactMobile', title: '联系手机', width: 140 },
    { colKey: 'packageId', title: '套餐', width: 120 },
    { colKey: 'accountCount', title: '账号数', width: 90 },
    { colKey: 'expireTime', title: '过期时间', width: 160 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
    void this.loadPackages();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<TenantRow>>>('/admin-api/system/tenant/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            name: this.queryName().trim(),
            contactName: this.queryContactName().trim(),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.tenants.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载租户失败');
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
    this.queryContactName.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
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

  async edit(row: TenantRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<TenantRow>>('/admin-api/system/tenant/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取租户失败');
      const tenant = result.data;
      this.editingId.set(tenant.id);
      this.form.set({
        name: tenant.name,
        contactName: tenant.contactName,
        contactMobile: tenant.contactMobile ?? '',
        packageId: tenant.packageId,
        accountCount: tenant.accountCount,
        expireTime: this.toDateTimeLocal(tenant.expireTime),
        status: tenant.status,
        websites: (tenant.websites ?? []).join(','),
        username: '',
        password: '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取租户失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim() || !form.contactName.trim()) {
      this.message.warning('租户名和联系人不能为空');
      return;
    }
    if (!form.packageId) {
      this.message.warning('请选择租户套餐');
      return;
    }
    if (!form.expireTime) {
      this.message.warning('请选择过期时间');
      return;
    }
    if (!this.editingId() && (!form.username || form.username.length < 4 || !form.password)) {
      this.message.warning('新增租户时必须填写管理员账号和密码');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        name: form.name.trim(),
        contactName: form.contactName.trim(),
        contactMobile: form.contactMobile.trim() || undefined,
        packageId: form.packageId,
        accountCount: Number(form.accountCount) || 0,
        expireTime: new Date(form.expireTime).getTime(),
        status: form.status,
        websites: form.websites
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        ...(this.editingId()
          ? {}
          : { username: form.username.trim(), password: form.password }),
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/tenant/update'
            : '/admin-api/system/tenant/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新租户' : '已新增租户');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleStatus(row: TenantRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const detail = await firstValueFrom(
        this.http.get<ApiResult<TenantRow>>('/admin-api/system/tenant/get', {
          params: { id: row.id },
        }),
      );
      if (detail.code !== 0 || !detail.data) throw new Error(detail.msg ?? '获取租户失败');
      const tenant = detail.data;
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/tenant/update', {
          id: tenant.id,
          name: tenant.name,
          contactName: tenant.contactName,
          contactMobile: tenant.contactMobile,
          packageId: tenant.packageId,
          accountCount: tenant.accountCount,
          expireTime: tenant.expireTime,
          status: nextStatus,
          websites: tenant.websites ?? [],
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '操作失败');
      this.message.success(nextStatus === 0 ? '已启用' : '已停用');
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '操作失败');
    }
  }

  askDelete(row: TenantRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/tenant/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除租户');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.tenants().length === 1 && this.pageNo() > 1) {
        this.pageNo.update((n) => n - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  packageName(packageId: number): string {
    return this.packageOptions().find((item) => item.value === packageId)?.label ?? String(packageId);
  }

  onPackageChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('packageId', single == null || single === '' ? null : Number(single));
  }

  onAccountCountChange(value: string): void {
    this.patchForm('accountCount', Number(value) || 0);
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onExpireTimeChange(event: Event): void {
    this.patchForm('expireTime', (event.target as HTMLInputElement).value);
  }

  patchForm<K extends keyof TenantForm>(key: K, value: TenantForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  private async loadPackages(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<{ id: number; name: string }[]>>(
          '/admin-api/system/tenant-package/simple-list',
        ),
      );
      if (result.code === 0) {
        this.packageOptions.set(
          (result.data ?? []).map((item) => ({ label: item.name, value: item.id })),
        );
      }
    } catch {
      // 套餐下拉失败不阻塞租户列表
    }
  }

  private toDateTimeLocal(timestamp?: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours(),
    )}:${pad(date.getMinutes())}`;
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
