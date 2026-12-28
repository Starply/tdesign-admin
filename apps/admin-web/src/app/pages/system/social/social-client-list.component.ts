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
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { SocialClientRow } from '../../../core/models';

interface SocialClientForm {
  name: string;
  socialType: number;
  userType: number;
  clientId: string;
  clientSecret: string;
  agentId: string;
  publicKey: string;
  status: number;
}

const EMPTY_FORM: SocialClientForm = {
  name: '',
  socialType: 34,
  userType: 1,
  clientId: '',
  clientSecret: '',
  agentId: '',
  publicKey: '',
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
            (valueChange)="querySocialType.set(asNumber($event))"
          />
          <t-select
            style="width: 140px;"
            placeholder="用户类型"
            clearable
            [options]="userTypeOptions"
            [value]="queryUserType()"
            (valueChange)="queryUserType.set(asNumber($event))"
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
            (valueChange)="patchForm('socialType', asNumber($event) ?? 10)"
          />
        </t-form-item>
        <t-form-item label="用户类型" name="userType">
          <t-select
            [options]="userTypeOptions"
            [value]="form().userType"
            (valueChange)="patchForm('userType', asNumber($event) ?? 1)"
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
        <t-form-item label="公钥" name="publicKey">
          <t-input
            name="publicKey"
            placeholder="社交平台回调验签公钥"
            [ngModel]="form().publicKey"
            (ngModelChange)="patchForm('publicKey', $event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="patchForm('status', asNumber($event) ?? 0)"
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
export class SocialClientListComponent extends CrudPage<SocialClientRow, SocialClientForm> {
  protected readonly pageUrl = '/admin-api/system/social-client/page';
  protected readonly entityName = '应用';

  readonly queryName = signal('');
  readonly querySocialType = signal<number | null>(null);
  readonly queryUserType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly socialTypeOptions = [
    { label: 'QQ', value: 10 },
    { label: '钉钉', value: 20 },
    { label: '企业微信', value: 30 },
    { label: '微信公众号', value: 31 },
    { label: '微信开放平台', value: 32 },
    { label: '微信小程序', value: 34 },
    { label: 'GitHub', value: 40 },
    { label: 'Gitee', value: 50 },
    { label: '支付宝', value: 60 },
  ];

  readonly userTypeOptions = [
    { label: '会员', value: 1 },
    { label: '管理员', value: 2 },
  ];

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '应用名', width: 220, ellipsis: true },
    { colKey: 'socialType', title: '社交平台', width: 140 },
    { colKey: 'userType', title: '用户类型', width: 110 },
    { colKey: 'clientId', title: '客户端编号', width: 220, ellipsis: true },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 140, fixed: 'right' },
  ];

  override emptyForm(): SocialClientForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      socialType: this.querySocialType(),
      userType: this.queryUserType(),
      status: this.queryStatus(),
    };
  }

  toForm(client: SocialClientRow): SocialClientForm {
    return {
      name: client.name,
      socialType: client.socialType,
      userType: client.userType,
      clientId: client.clientId,
      clientSecret: client.clientSecret,
      agentId: client.agentId ?? '',
      publicKey: client.publicKey ?? '',
      status: client.status,
    };
  }

  protected override toPayload(form: SocialClientForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      socialType: form.socialType,
      userType: form.userType,
      clientId: form.clientId.trim(),
      clientSecret: form.clientSecret.trim(),
      agentId: form.agentId.trim() || undefined,
      publicKey: form.publicKey.trim(),
      status: form.status,
    };
  }

  protected override validateForm(form: SocialClientForm): string | null {
    if (!form.name.trim() || !form.clientId.trim()) return '应用名和客户端编号不能为空';
    // 与后端 SocialClientSaveReqVO 对齐：仅企业微信需要 agentId、支付宝小程序需要 publicKey
    if (form.socialType === 30 && !form.agentId.trim()) return '企业微信的 AgentId 不能为空';
    if (form.socialType === 34 && !form.publicKey.trim()) return '支付宝小程序的公钥不能为空';
    return null;
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.querySocialType.set(null);
    this.queryUserType.set(null);
    this.queryStatus.set(null);
  }

  socialTypeLabel(type?: number): string {
    return this.socialTypeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }

  userTypeLabel(type?: number): string {
    return this.userTypeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }
}
