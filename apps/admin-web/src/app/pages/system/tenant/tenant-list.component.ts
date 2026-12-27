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
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, OptionRow, TenantRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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
    BatchDeleteDialogComponent,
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
            (valueChange)="patchForm('packageId', asNumber($event))"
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
            (valueChange)="patchForm('status', asNumber($event) ?? 0)"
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

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />
  `,
  styles: [
    `
      .native-date {
        width: 100%;
        height: 32px;
        padding: 0 10px;
        border: 1px solid var(--app-card-border);
        border-radius: 3px;
        background: var(--app-card-bg);
        color: var(--app-text);
        font-size: 14px;
        outline: none;
      }

      .native-date:focus {
        border-color: var(--app-brand);
      }
    `,
  ],
})
export class TenantListComponent extends CrudPage<TenantRow, TenantForm> {
  protected readonly pageUrl = '/admin-api/system/tenant/page';
  protected readonly entityName = '租户';

  readonly queryName = signal('');
  readonly queryContactName = signal('');
  readonly queryStatus = signal<number | null>(null);
  readonly packageOptions = signal<OptionRow[]>([]);

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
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

  override emptyForm(): TenantForm {
    return { ...EMPTY_FORM };
  }

  protected override initExtra(): void {
    void this.loadPackages();
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      contactName: this.queryContactName().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(tenant: TenantRow): TenantForm {
    return {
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
    };
  }

  protected override toPayload(form: TenantForm): Record<string, unknown> {
    return {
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
  }

  protected override validateForm(form: TenantForm): string | null {
    if (!form.name.trim() || !form.contactName.trim()) return '租户名和联系人不能为空';
    if (!form.packageId) return '请选择租户套餐';
    if (!form.expireTime) return '请选择过期时间';
    if (!this.editingId() && (!form.username || form.username.length < 4 || !form.password)) {
      return '新增租户时必须填写管理员账号和密码';
    }
    return null;
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryContactName.set('');
    this.queryStatus.set(null);
  }

  override openCreate(): void {
    void this.loadPackages().then(() => super.openCreate());
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/system/tenant/export-excel', '租户列表.xlsx');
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
      this.message.error(this.errorText(error, '操作失败'));
    }
  }

  packageName(packageId: number): string {
    return (
      this.packageOptions().find((item) => item.value === packageId)?.label ??
      String(packageId)
    );
  }

  onAccountCountChange(value: string | number): void {
    this.patchForm('accountCount', Number(value) || 0);
  }

  onExpireTimeChange(event: Event): void {
    this.patchForm('expireTime', (event.target as HTMLInputElement).value);
  }

  private async loadPackages(): Promise<void> {
    if (this.packageOptions().length) return;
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
}
