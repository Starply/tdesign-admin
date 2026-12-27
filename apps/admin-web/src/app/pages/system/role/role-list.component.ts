import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TCheckbox,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
  TTree,
} from '@tdesign-ng/components';
import type { TableColumn, TreeOption, TreeValue } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, DeptRow, MenuRow, RoleRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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

const DATA_SCOPE_OPTIONS = [
  { label: '全部数据权限', value: 1 },
  { label: '指定部门数据权限', value: 2 },
  { label: '本部门数据权限', value: 3 },
  { label: '本部门及以下数据权限', value: 4 },
  { label: '仅本人数据权限', value: 5 },
];

/** 菜单 / 部门树转成 t-tree 的数据结构。 */
function toTreeOptions(nodes: Array<{ id: number; name: string; children?: any[] }>): TreeOption[] {
  return nodes.map((node) => ({
    value: node.id,
    label: node.name,
    ...(node.children?.length ? { children: toTreeOptions(node.children) } : {}),
  }));
}

/** 记录每个节点的上级，保存角色菜单时补齐未全选的祖先目录。 */
function collectParents(nodes: Array<{ id: number; parentId?: number; children?: any[] }>, parents: Map<number, number>): void {
  for (const node of nodes) {
    parents.set(node.id, node.parentId ?? 0);
    if (node.children?.length) collectParents(node.children, parents);
  }
}

/** 收集树中全部节点 id。 */
function collectAllIds(nodes: Array<{ id: number; children?: any[] }>): number[] {
  return nodes.flatMap((node) => [
    node.id,
    ...(node.children?.length ? collectAllIds(node.children) : []),
  ]);
}

/** 收集 t-tree 数据中全部非叶子节点值（用于全部展开）。 */
function collectExpandableIds(nodes: TreeOption[]): number[] {
  return nodes.flatMap((node) =>
    Array.isArray(node.children) && node.children.length
      ? [Number(node.value), ...collectExpandableIds(node.children)]
      : [],
  );
}

@Component({
  selector: 'app-role-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TCheckbox,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TForm,
    TFormItem,
    TInput,
    TSelect,
    TTextarea,
    TTree,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">角色管理</h2>
          <p class="page-subtitle">维护角色、菜单权限与数据权限范围。</p>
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
          <t-button variant="outline" [loading]="exporting()" (click)="exportRoles()">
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
          <ng-template tTableCell="type" let-row>
            <t-tag [theme]="row.type === 1 ? 'default' : 'primary'" variant="light">
              {{ row.type === 1 ? '内置' : '自定义' }}
            </t-tag>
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
            <t-button variant="text" theme="primary" (click)="openAssignMenu(row)">
              菜单权限
            </t-button>
            <t-button variant="text" theme="primary" (click)="openDataPermission(row)">
              数据权限
            </t-button>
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

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />

    <t-dialog
      [visible]="menuVisible()"
      header="菜单权限"
      [confirmBtn]="'保存'"
      [confirmLoading]="menuSaving()"
      [width]="720"
      (visibleChange)="menuVisible.set($event)"
      (confirm)="saveAssignMenu()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="角色名称">
          <t-tag variant="light">{{ menuRole()?.name }}</t-tag>
        </t-form-item>
        <t-form-item label="角色标识">
          <t-tag variant="light">{{ menuRole()?.code }}</t-tag>
        </t-form-item>
        <t-form-item label="菜单权限">
          <div class="tree-box">
            <div class="tree-box__toolbar">
              <t-checkbox
                label="全选"
                [checked]="allMenusChecked()"
                (checkedChange)="toggleAllMenus($event)"
              />
              <t-checkbox
                label="展开全部"
                [checked]="menuExpanded()"
                (checkedChange)="toggleExpandMenus($event)"
              />
              <span>已选 {{ assignMenuIds().length }} 个菜单，保存时自动补齐上级目录。</span>
            </div>
            <t-tree
              [data]="menuOptions()"
              [value]="assignMenuIds()"
              [expanded]="menuExpandedKeys()"
              [loading]="menuLoading()"
              valueMode="all"
              checkable
              height="360px"
              [scroll]="treeScroll"
              (valueChange)="onMenuValueChange($event)"
            />
          </div>
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="dataScopeVisible()"
      header="数据权限"
      [confirmBtn]="'保存'"
      [confirmLoading]="dataScopeSaving()"
      [width]="760"
      (visibleChange)="dataScopeVisible.set($event)"
      (confirm)="saveDataPermission()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="角色名称">
          <t-tag variant="light">{{ dataScopeRole()?.name }}</t-tag>
        </t-form-item>
        <t-form-item label="角色标识">
          <t-tag variant="light">{{ dataScopeRole()?.code }}</t-tag>
        </t-form-item>
        <t-form-item label="权限范围">
          <t-select
            [options]="dataScopeOptions"
            [value]="dataScope()"
            (valueChange)="dataScope.set(asNumber($event) ?? 1)"
          />
        </t-form-item>
        @if (dataScope() === 2) {
          <t-form-item label="部门范围">
            <div class="tree-box">
              <div class="tree-box__toolbar">
                <t-checkbox
                  label="全选"
                  [checked]="allDeptsChecked()"
                  (checkedChange)="toggleAllDepts($event)"
                />
                <span>已选 {{ deptCheckedIds().length }} 个部门。</span>
              </div>
              <t-tree
                [data]="deptOptions()"
                [value]="deptCheckedIds()"
                [loading]="deptLoading()"
                valueMode="all"
                checkable
                expandAll
                height="320px"
                [scroll]="treeScroll"
                (valueChange)="onDeptValueChange($event)"
              />
            </div>
          </t-form-item>
        }
      </t-form>
    </t-dialog>
  `,
  styles: [
    `
      .tree-box {
        width: 100%;
        padding: 8px;
        border: 1px solid var(--app-card-border);
        border-radius: 6px;
      }

      .tree-box__toolbar {
        display: flex;
        align-items: center;
        gap: 16px;
        margin-bottom: 8px;
        color: var(--app-text-secondary);
        font-size: 12px;
      }
    `,
  ],
})
export class RoleListComponent extends CrudPage<RoleRow, RoleForm> {
  protected readonly pageUrl = '/admin-api/system/role/page';
  protected readonly entityName = '角色';

  readonly queryName = signal('');
  readonly queryCode = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly treeScroll = { type: 'virtual' as const, rowHeight: 34 };
  readonly dataScopeOptions = DATA_SCOPE_OPTIONS;

  readonly menuVisible = signal(false);
  readonly menuRole = signal<RoleRow | null>(null);
  readonly menuLoading = signal(false);
  readonly menuSaving = signal(false);
  readonly menuOptions = signal<TreeOption[]>([]);
  readonly allMenuIds = signal<number[]>([]);
  readonly assignMenuIds = signal<TreeValue[]>([]);
  readonly menuExpanded = signal(false);
  readonly menuExpandedKeys = signal<TreeValue[]>([]);
  readonly allMenusChecked = computed(() => {
    const ids = this.allMenuIds();
    const selected = new Set(this.assignMenuIds().map(Number));
    return ids.length > 0 && ids.every((id) => selected.has(id));
  });

  readonly dataScopeVisible = signal(false);
  readonly dataScopeRole = signal<RoleRow | null>(null);
  readonly dataScope = signal<number>(1);
  readonly dataScopeSaving = signal(false);
  readonly deptLoading = signal(false);
  readonly deptOptions = signal<TreeOption[]>([]);
  readonly allDeptIds = signal<number[]>([]);
  readonly deptCheckedIds = signal<TreeValue[]>([]);
  readonly allDeptsChecked = computed(() => {
    const ids = this.allDeptIds();
    const selected = new Set(this.deptCheckedIds().map(Number));
    return ids.length > 0 && ids.every((id) => selected.has(id));
  });

  private readonly menuParents = new Map<number, number>();

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'name', title: '角色名称', width: 140 },
    { colKey: 'code', title: '角色标识', width: 160 },
    { colKey: 'type', title: '角色类型', width: 90 },
    { colKey: 'sort', title: '显示顺序', width: 90 },
    { colKey: 'status', title: '状态', width: 80 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 320, fixed: 'right' },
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

  async exportRoles(): Promise<void> {
    await this.exportExcel('/admin-api/system/role/export-excel', '角色列表.xlsx');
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

  async openAssignMenu(row: RoleRow): Promise<void> {
    this.menuRole.set(row);
    this.menuVisible.set(true);
    this.menuLoading.set(true);
    this.assignMenuIds.set([]);
    this.menuExpanded.set(false);
    this.menuExpandedKeys.set([]);
    try {
      const [menuResult, checkedResult] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<MenuRow[]>>('/admin-api/system/menu/list'),
        ),
        firstValueFrom(
          this.http.get<ApiResult<number[]>>('/admin-api/system/permission/list-role-menus', {
            params: { roleId: row.id },
          }),
        ),
      ]);
      if (menuResult.code !== 0) throw new Error(menuResult.msg ?? '加载菜单失败');
      if (checkedResult.code !== 0) throw new Error(checkedResult.msg ?? '加载角色菜单失败');
      const tree = buildTree(menuResult.data ?? []);
      this.menuParents.clear();
      collectParents(tree, this.menuParents);
      this.menuOptions.set(toTreeOptions(tree));
      this.allMenuIds.set(collectAllIds(tree));
      this.assignMenuIds.set(checkedResult.data ?? []);
    } catch (error) {
      this.message.error(this.errorText(error, '加载菜单权限失败'));
    } finally {
      this.menuLoading.set(false);
    }
  }

  onMenuValueChange(value: TreeValue[]): void {
    this.assignMenuIds.set(value);
  }

  toggleAllMenus(checked: boolean): void {
    this.assignMenuIds.set(checked ? this.allMenuIds() : []);
  }

  toggleExpandMenus(expanded: boolean): void {
    this.menuExpanded.set(expanded);
    this.menuExpandedKeys.set(expanded ? collectExpandableIds(this.menuOptions()) : []);
  }

  async saveAssignMenu(): Promise<void> {
    const role = this.menuRole();
    if (!role) return;
    const ids = new Set<number>();
    for (const value of this.assignMenuIds()) {
      let current = Number(value);
      while (current && !ids.has(current)) {
        ids.add(current);
        current = this.menuParents.get(current) ?? 0;
      }
    }
    if (!ids.size) {
      this.message.warning('请至少勾选一个菜单');
      return;
    }
    this.menuSaving.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<boolean>>('/admin-api/system/permission/assign-role-menu', {
          roleId: role.id,
          menuIds: [...ids],
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存菜单权限失败');
      this.message.success('菜单权限保存成功');
      this.menuVisible.set(false);
    } catch (error) {
      this.message.error(this.errorText(error, '保存菜单权限失败'));
    } finally {
      this.menuSaving.set(false);
    }
  }

  async openDataPermission(row: RoleRow): Promise<void> {
    this.dataScopeRole.set(row);
    this.dataScope.set(row.dataScope ?? 1);
    this.deptCheckedIds.set(row.dataScopeDeptIds ?? []);
    this.dataScopeVisible.set(true);
    this.deptLoading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DeptRow[]>>('/admin-api/system/dept/list'),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载部门失败');
      const tree = buildTree(result.data ?? []);
      this.deptOptions.set(toTreeOptions(tree));
      this.allDeptIds.set(collectAllIds(tree));
    } catch (error) {
      this.message.error(this.errorText(error, '加载部门失败'));
    } finally {
      this.deptLoading.set(false);
    }
  }

  onDeptValueChange(value: TreeValue[]): void {
    this.deptCheckedIds.set(value);
  }

  toggleAllDepts(checked: boolean): void {
    this.deptCheckedIds.set(checked ? this.allDeptIds() : []);
  }

  async saveDataPermission(): Promise<void> {
    const role = this.dataScopeRole();
    if (!role) return;
    const scope = this.dataScope();
    this.dataScopeSaving.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<boolean>>(
          '/admin-api/system/permission/assign-role-data-scope',
          {
            roleId: role.id,
            dataScope: scope,
            dataScopeDeptIds: scope === 2 ? this.deptCheckedIds().map(Number) : [],
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存数据权限失败');
      this.message.success('数据权限保存成功');
      this.dataScopeVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '保存数据权限失败'));
    } finally {
      this.dataScopeSaving.set(false);
    }
  }
}
