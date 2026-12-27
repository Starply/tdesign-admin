import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TCheckbox,
  TDialog,
  TDropdown,
  TForm,
  TFormItem,
  TInput,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
  TUpload,
} from '@tdesign-ng/components';
import type {
  DropdownClickEvent,
  DropdownOption,
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  UploadFile,
} from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, OptionRow, UserRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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

interface UserImportResult {
  createUsernames?: string[];
  updateUsernames?: string[];
  failureUsernames?: Record<string, string>;
}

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
    TDropdown,
    TForm,
    TFormItem,
    TInput,
    TSelect,
    TTextarea,
    TUpload,
    TCheckbox,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">用户管理</h2>
          <p class="page-subtitle">维护系统用户账号、部门与岗位信息，支持导入导出、分配角色与重置密码。</p>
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
          <t-button variant="outline" (click)="openImport()">导入</t-button>
          <t-button variant="outline" [loading]="exporting()" (click)="exportUsers()">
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
            <t-dropdown
              [options]="rowOptions"
              trigger="click"
              placement="bottom-right"
              (click)="onRowAction($event, row)"
            >
              <t-button variant="text" theme="primary">更多</t-button>
            </t-dropdown>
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

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />

    <t-dialog
      [visible]="resetPwdVisible()"
      header="重置密码"
      [confirmBtn]="'确定'"
      [confirmLoading]="resettingPwd()"
      (visibleChange)="resetPwdVisible.set($event)"
      (confirm)="confirmResetPwd()"
    >
      <p class="page-subtitle" style="margin-bottom: 12px;">
        为用户「{{ resetPwdRow()?.nickname }}」设置新密码（4-16 位）。
      </p>
      <t-input
        type="password"
        placeholder="请输入新密码"
        [ngModel]="resetPwdValue()"
        (ngModelChange)="resetPwdValue.set($event)"
      />
    </t-dialog>

    <t-dialog
      [visible]="assignVisible()"
      header="分配角色"
      [confirmBtn]="'保存'"
      [confirmLoading]="assignSaving()"
      (visibleChange)="assignVisible.set($event)"
      (confirm)="saveAssignRole()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="用户名称">
          <t-input [ngModel]="assignRow()?.username ?? ''" [disabled]="true" />
        </t-form-item>
        <t-form-item label="用户昵称">
          <t-input [ngModel]="assignRow()?.nickname ?? ''" [disabled]="true" />
        </t-form-item>
        <t-form-item label="角色">
          <t-select
            placeholder="请选择角色"
            multiple
            [loading]="assignLoading()"
            [options]="roleOptions()"
            [value]="assignRoleIds()"
            (valueChange)="onAssignRoleChange($event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="importVisible()"
      header="用户导入"
      [confirmBtn]="importResult() ? '关闭' : '确定导入'"
      [confirmLoading]="importing()"
      [width]="460"
      (visibleChange)="importVisible.set($event)"
      (confirm)="onImportConfirm()"
    >
      <t-upload
        accept=".xlsx,.xls"
        [max]="1"
        [autoUpload]="false"
        [files]="importFiles()"
        (filesChange)="importFiles.set($event)"
      />
      <div style="margin-top: 12px; display: flex; align-items: center; gap: 8px;">
        <t-checkbox
          [checked]="importUpdateSupport()"
          (checkedChange)="importUpdateSupport.set($event)"
        />
        <span>是否更新已经存在的用户数据</span>
      </div>
      <p class="page-subtitle" style="margin-top: 8px;">
        仅允许导入 xls、xlsx 格式文件。
        <a href="javascript:void(0)" (click)="downloadImportTemplate()">下载模板</a>
      </p>
      @if (importResult()) {
        <pre
          style="margin: 12px 0 0; padding: 10px; border-radius: 6px; background: var(--app-bg); white-space: pre-wrap; font-size: 12px; line-height: 1.7;"
        >{{ importResult() }}</pre>
      }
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
  readonly roleOptions = signal<OptionRow[]>([]);

  readonly resetPwdVisible = signal(false);
  readonly resetPwdRow = signal<UserRow | null>(null);
  readonly resetPwdValue = signal('');
  readonly resettingPwd = signal(false);

  readonly assignVisible = signal(false);
  readonly assignRow = signal<UserRow | null>(null);
  readonly assignRoleIds = signal<number[]>([]);
  readonly assignLoading = signal(false);
  readonly assignSaving = signal(false);

  readonly importVisible = signal(false);
  readonly importing = signal(false);
  readonly importUpdateSupport = signal(false);
  readonly importFiles = signal<UploadFile[]>([]);
  readonly importResult = signal('');

  readonly rowOptions: DropdownOption[] = [
    { content: '分配角色', value: 'assign-role' },
    { content: '重置密码', value: 'reset-pwd' },
    { content: '删除', value: 'delete', divider: true, theme: 'error' },
  ];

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
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'username', title: '用户名', width: 120 },
    { colKey: 'nickname', title: '昵称', width: 120 },
    { colKey: 'deptName', title: '部门', width: 120 },
    { colKey: 'mobile', title: '手机号', width: 130 },
    { colKey: 'sex', title: '性别', width: 70 },
    { colKey: 'status', title: '状态', width: 80 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 220, fixed: 'right' },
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

  async exportUsers(): Promise<void> {
    await this.exportExcel('/admin-api/system/user/export-excel', '用户列表.xlsx');
  }

  openImport(): void {
    this.importFiles.set([]);
    this.importUpdateSupport.set(false);
    this.importResult.set('');
    this.importVisible.set(true);
  }

  downloadImportTemplate(): void {
    void this.downloadFile('/admin-api/system/user/get-import-template', '用户导入模版.xls');
  }

  async onImportConfirm(): Promise<void> {
    if (this.importResult()) {
      this.importVisible.set(false);
      return;
    }
    const file = this.importFiles()[0]?.raw;
    if (!file) {
      this.message.warning('请先选择要导入的 Excel 文件');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    this.importing.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<UserImportResult>>('/admin-api/system/user/import', formData, {
          params: { updateSupport: this.importUpdateSupport() ? 1 : 0 },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '导入失败');
      const data = result.data ?? {};
      const created = data.createUsernames ?? [];
      const updated = data.updateUsernames ?? [];
      const failures = data.failureUsernames ?? {};
      const failureCount = Object.keys(failures).length;
      const lines = [
        `上传成功数量：${created.length}${created.length ? '（' + created.join('、') + '）' : ''}`,
        `更新成功数量：${updated.length}${updated.length ? '（' + updated.join('、') + '）' : ''}`,
        `更新失败数量：${failureCount}`,
        ...Object.entries(failures).map(([username, reason]) => `- ${username}：${reason}`),
      ];
      this.importResult.set(lines.join('\n'));
      this.message.success(`导入完成：新增 ${created.length}，更新 ${updated.length}，失败 ${failureCount}`);
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '导入失败'));
    } finally {
      this.importing.set(false);
    }
  }

  onRowAction(event: DropdownClickEvent, row: UserRow): void {
    switch (event.item.value) {
      case 'assign-role':
        void this.openAssignRole(row);
        break;
      case 'reset-pwd':
        this.openResetPwd(row);
        break;
      case 'delete':
        this.askDelete(row);
        break;
    }
  }

  openResetPwd(row: UserRow): void {
    this.resetPwdRow.set(row);
    this.resetPwdValue.set('');
    this.resetPwdVisible.set(true);
  }

  async confirmResetPwd(): Promise<void> {
    const row = this.resetPwdRow();
    if (!row) return;
    const password = this.resetPwdValue().trim();
    if (password.length < 4 || password.length > 16) {
      this.message.warning('密码长度需为 4-16 位');
      return;
    }
    this.resettingPwd.set(true);
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/user/update-password', {
          id: row.id,
          password,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '重置密码失败');
      this.message.success('密码重置成功');
      this.resetPwdVisible.set(false);
    } catch (error) {
      this.message.error(this.errorText(error, '重置密码失败'));
    } finally {
      this.resettingPwd.set(false);
    }
  }

  async openAssignRole(row: UserRow): Promise<void> {
    this.assignRow.set(row);
    this.assignRoleIds.set([]);
    this.assignVisible.set(true);
    this.assignLoading.set(true);
    try {
      const [roleResult, selectedResult] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<Array<{ id: number; name: string }>>>(
            '/admin-api/system/role/simple-list',
          ),
        ),
        firstValueFrom(
          this.http.get<ApiResult<number[]>>('/admin-api/system/permission/list-user-roles', {
            params: { userId: row.id },
          }),
        ),
      ]);
      if (roleResult.code !== 0) throw new Error(roleResult.msg ?? '加载角色失败');
      if (selectedResult.code !== 0) throw new Error(selectedResult.msg ?? '加载用户角色失败');
      this.roleOptions.set(
        (roleResult.data ?? []).map((role) => ({ label: role.name, value: role.id })),
      );
      this.assignRoleIds.set(selectedResult.data ?? []);
    } catch (error) {
      this.message.error(this.errorText(error, '加载角色失败'));
    } finally {
      this.assignLoading.set(false);
    }
  }

  onAssignRoleChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.assignRoleIds.set(Array.isArray(value) ? value.map(Number) : []);
  }

  async saveAssignRole(): Promise<void> {
    const row = this.assignRow();
    if (!row) return;
    this.assignSaving.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<boolean>>('/admin-api/system/permission/assign-user-role', {
          userId: row.id,
          roleIds: this.assignRoleIds(),
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '分配角色失败');
      this.message.success('分配角色成功');
      this.assignVisible.set(false);
    } catch (error) {
      this.message.error(this.errorText(error, '分配角色失败'));
    } finally {
      this.assignSaving.set(false);
    }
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
