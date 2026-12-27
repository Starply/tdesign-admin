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
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
} from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, OptionRow, UserRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';

interface DeptNode {
  id: number;
  name: string;
  parentId: number;
  children?: DeptNode[];
}

interface PostRow {
  id: number;
  name: string;
}

interface UserForm {
  username: string;
  nickname: string;
  password: string;
  deptId: number | null;
  postIds: number[];
  mobile: string;
  email: string;
  sex: number;
  remark: string;
}

const EMPTY_FORM: UserForm = {
  username: '',
  nickname: '',
  password: '',
  deptId: null,
  postIds: [],
  mobile: '',
  email: '',
  sex: 0,
  remark: '',
};

@Component({
  selector: 'app-user-list',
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
          <h2 class="page-title">用户管理</h2>
          <p class="page-subtitle">真实后端 /system/user 接口，支持查询、新增、编辑、删除与状态切换。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增用户</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="用户名"
            [ngModel]="queryUsername()"
            (ngModelChange)="queryUsername.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="手机号"
            [ngModel]="queryMobile()"
            (ngModelChange)="queryMobile.set($event)"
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
          <ng-template tTableCell="sex" let-row>
            {{ sexText(row.sex) }}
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
      [header]="editingId() ? '编辑用户' : '新增用户'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="90">
        <t-form-item label="用户账号" name="username">
          <t-input
            name="username"
            placeholder="4-30 位数字或字母"
            [disabled]="!!editingId()"
            [ngModel]="form().username"
            (ngModelChange)="patchForm('username', $event)"
          />
        </t-form-item>
        <t-form-item label="用户昵称" name="nickname">
          <t-input
            name="nickname"
            placeholder="请输入昵称"
            [ngModel]="form().nickname"
            (ngModelChange)="patchForm('nickname', $event)"
          />
        </t-form-item>
        @if (!editingId()) {
          <t-form-item label="初始密码" name="password">
            <t-input
              name="password"
              type="password"
              placeholder="4-16 位"
              [ngModel]="form().password"
              (ngModelChange)="patchForm('password', $event)"
            />
          </t-form-item>
        }
        <t-form-item label="所属部门" name="deptId">
          <t-select
            placeholder="请选择部门"
            [options]="deptOptions()"
            [value]="form().deptId"
            (valueChange)="patchForm('deptId', asNumber($event))"
          />
        </t-form-item>
        <t-form-item label="岗位" name="postIds">
          <t-select
            placeholder="可多选"
            multiple
            [options]="postOptions()"
            [value]="form().postIds"
            (valueChange)="onPostIdsChange($event)"
          />
        </t-form-item>
        <t-form-item label="手机号" name="mobile">
          <t-input
            name="mobile"
            placeholder="请输入手机号"
            [ngModel]="form().mobile"
            (ngModelChange)="patchForm('mobile', $event)"
          />
        </t-form-item>
        <t-form-item label="邮箱" name="email">
          <t-input
            name="email"
            placeholder="请输入邮箱"
            [ngModel]="form().email"
            (ngModelChange)="patchForm('email', $event)"
          />
        </t-form-item>
        <t-form-item label="性别" name="sex">
          <t-select
            [options]="sexOptions"
            [value]="form().sex"
            (valueChange)="patchForm('sex', asNumber($event) ?? 0)"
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
      header="删除用户"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除用户「{{ pendingDelete()?.username }}」吗？该操作不可恢复。
    </t-dialog>
  `,
})
export class UserListComponent extends CrudPage<UserRow, UserForm> {
  protected readonly pageUrl = '/admin-api/system/user/page';
  protected readonly entityName = '用户';

  readonly queryUsername = signal('');
  readonly queryMobile = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly deptOptions = signal<OptionRow[]>([]);
  readonly postOptions = signal<OptionRow[]>([]);

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];
  readonly sexOptions = [
    { label: '未知', value: 0 },
    { label: '男', value: 1 },
    { label: '女', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'username', title: '用户名', width: 130 },
    { colKey: 'nickname', title: '昵称', width: 130 },
    { colKey: 'deptName', title: '部门', width: 130 },
    { colKey: 'mobile', title: '手机号', width: 140 },
    { colKey: 'sex', title: '性别', width: 80 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  override emptyForm(): UserForm {
    return { ...EMPTY_FORM, postIds: [] };
  }

  protected override initExtra(): void {
    void this.loadOptions();
  }

  protected override queryParams() {
    return {
      username: this.queryUsername().trim(),
      mobile: this.queryMobile().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(user: UserRow): UserForm {
    return {
      username: user.username,
      nickname: user.nickname,
      password: '',
      deptId: user.deptId ?? null,
      postIds: user.postIds ?? [],
      mobile: user.mobile ?? '',
      email: user.email ?? '',
      sex: user.sex ?? 0,
      remark: user.remark ?? '',
    };
  }

  protected override toPayload(form: UserForm): Record<string, unknown> {
    return {
      username: form.username.trim(),
      nickname: form.nickname.trim(),
      deptId: form.deptId ?? undefined,
      postIds: form.postIds,
      mobile: form.mobile.trim() || undefined,
      email: form.email.trim() || undefined,
      sex: form.sex,
      remark: form.remark.trim() || undefined,
      ...(this.editingId() ? {} : { password: form.password }),
    };
  }

  protected override validateForm(form: UserForm): string | null {
    if (!form.username.trim() || !form.nickname.trim()) return '用户账号和昵称不能为空';
    if (!this.editingId() && (!form.password || form.password.length < 4)) {
      return '初始密码长度需为 4-16 位';
    }
    return null;
  }

  protected override resetQuery(): void {
    this.queryUsername.set('');
    this.queryMobile.set('');
    this.queryStatus.set(null);
  }

  override openCreate(): void {
    void this.ensureOptions().then(() => super.openCreate());
  }

  override async edit(row: UserRow): Promise<void> {
    await this.ensureOptions();
    await super.edit(row);
  }

  async toggleStatus(row: UserRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/user/update-status', {
          id: row.id,
          status: nextStatus,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '操作失败');
      this.message.success(nextStatus === 0 ? '已启用' : '已停用');
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '操作失败'));
    }
  }

  onPostIdsChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.patchForm('postIds', Array.isArray(value) ? value.map(Number) : []);
  }

  sexText(sex?: number): string {
    return sex === 1 ? '男' : sex === 2 ? '女' : '未知';
  }

  private async loadOptions(): Promise<void> {
    const [deptResult, postResult] = await Promise.allSettled([
      firstValueFrom(this.http.get<ApiResult<DeptNode[]>>('/admin-api/system/dept/list')),
      firstValueFrom(
        this.http.get<ApiResult<PostRow[]>>('/admin-api/system/post/simple-list'),
      ),
    ]);
    if (deptResult.status === 'fulfilled' && deptResult.value.code === 0) {
      this.deptOptions.set(this.flattenDepts(buildTree(deptResult.value.data)));
    }
    if (postResult.status === 'fulfilled' && postResult.value.code === 0) {
      this.postOptions.set(
        (postResult.value.data ?? []).map((post) => ({
          label: post.name,
          value: post.id,
        })),
      );
    }
  }

  private async ensureOptions(): Promise<void> {
    if (this.deptOptions().length && this.postOptions().length) return;
    await this.loadOptions();
  }

  private flattenDepts(nodes: DeptNode[], depth = 0): OptionRow[] {
    return nodes.flatMap((node) => [
      { label: `${'— '.repeat(depth)}${node.name}`, value: node.id },
      ...(node.children ? this.flattenDepts(node.children, depth + 1) : []),
    ]);
  }
}
