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
import { ApiResult, RoleRow } from '../../../core/models';

interface RoleForm {
  name: string;
  code: string;
  sort: number;
  status: number;
  remark: string;
}

const EMPTY_FORM: RoleForm = {
  name: '',
  code: '',
  sort: 0,
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-role-list',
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
          <h2 class="page-title">角色管理</h2>
          <p class="page-subtitle">真实后端 /system/role 接口，支持查询、新增、编辑、删除与状态切换。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增角色</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="角色名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="角色标识"
            [ngModel]="queryCode()"
            (ngModelChange)="queryCode.set($event)"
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
      [header]="editingId() ? '编辑角色' : '新增角色'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="640"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="角色名称" name="name">
          <t-input
            name="name"
            placeholder="请输入角色名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="角色标识" name="code">
          <t-input
            name="code"
            placeholder="如 system_admin"
            [ngModel]="form().code"
            (ngModelChange)="patchForm('code', $event)"
          />
        </t-form-item>
        <t-form-item label="显示顺序" name="sort">
          <t-input
            name="sort"
            type="number"
            [ngModel]="form().sort"
            (ngModelChange)="patchForm('sort', +$event || 0)"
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
      header="删除角色"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除角色「{{ pendingDelete()?.name }}」吗？该操作不可恢复。
    </t-dialog>
  `,
})
export class RoleListComponent extends CrudPage<RoleRow, RoleForm> {
  protected readonly pageUrl = '/admin-api/system/role/page';
  protected readonly entityName = '角色';

  readonly queryName = signal('');
  readonly queryCode = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '角色名称', width: 160 },
    { colKey: 'code', title: '角色标识', width: 180 },
    { colKey: 'sort', title: '排序', width: 90 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  override emptyForm(): RoleForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      code: this.queryCode().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(role: RoleRow): RoleForm {
    return {
      name: role.name,
      code: role.code,
      sort: role.sort ?? 0,
      status: role.status,
      remark: role.remark ?? '',
    };
  }

  protected override toPayload(form: RoleForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      code: form.code.trim(),
      sort: Number(form.sort) || 0,
      status: form.status,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: RoleForm): string | null {
    return form.name.trim() && form.code.trim() ? null : '角色名称和标识不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryCode.set('');
    this.queryStatus.set(null);
  }

  async toggleStatus(row: RoleRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/role/update', {
          id: row.id,
          name: row.name,
          code: row.code,
          sort: row.sort,
          status: nextStatus,
          remark: row.remark,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '操作失败');
      this.message.success(nextStatus === 0 ? '已启用' : '已停用');
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '操作失败'));
    }
  }
}
