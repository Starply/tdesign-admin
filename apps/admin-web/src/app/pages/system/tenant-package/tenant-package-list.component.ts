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
  TTree,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
  TreeOption,
  TreeValue,
} from '@tdesign-ng/components';

import {
  ApiResult,
  MenuRow,
  PageResult,
  TenantPackageRow,
} from '../../../core/models';
import { buildTree } from '../../../core/tree.util';

interface TenantPackageForm {
  name: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: TenantPackageForm = {
  name: '',
  status: 0,
  remark: '',
};

/** 菜单树转成 t-tree 的数据结构，按钮节点一并保留（套餐要按按钮授权）。 */
function toTreeOptions(nodes: MenuRow[]): TreeOption[] {
  return nodes.map((node) => ({
    value: node.id,
    label: node.name,
    ...(node.children?.length ? { children: toTreeOptions(node.children) } : {}),
  }));
}

/** 记录每个菜单的上级，保存时用于补齐祖先节点。 */
function collectParents(nodes: MenuRow[], parents: Map<number, number>): void {
  for (const node of nodes) {
    parents.set(node.id, node.parentId ?? 0);
    if (node.children?.length) collectParents(node.children, parents);
  }
}

@Component({
  selector: 'app-tenant-package-list',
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
    TTree,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">租户套餐管理</h2>
          <p class="page-subtitle">
            真实后端 /system/tenant-package 接口，维护套餐名称、状态与可用的菜单权限。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增套餐</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="套餐名称"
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
          maxHeight="calc(100vh - 400px)"
          rowKey="id"
          [data]="packages()"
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
      [header]="editingId() ? '编辑租户套餐' : '新增租户套餐'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="套餐名称" name="name">
          <t-input
            name="name"
            placeholder="请输入套餐名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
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
        <t-form-item label="菜单权限" name="menuIds">
          <div class="menu-tree">
            <div class="menu-tree__toolbar">
              <span>已选 {{ checkedMenuIds().length }} 个菜单，勾选菜单时自动保存其上级目录。</span>
            </div>
            <t-tree
              [data]="menuOptions()"
              [value]="checkedMenuIds()"
              [loading]="menuLoading()"
              checkable
              checkStrictly
              [expandLevel]="1"
              height="320px"
              [scroll]="treeScroll"
              (valueChange)="onMenuValueChange($event)"
            />
          </div>
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除租户套餐"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除租户套餐「{{ pendingDelete()?.name }}」吗？仍在使用的租户会失去对应菜单权限。
    </t-dialog>
  `,
  styles: [
    `
      .menu-tree {
        width: 100%;
        border: 1px solid #e7e7e7;
        border-radius: 3px;
        padding: 8px;
      }

      .menu-tree__toolbar {
        margin-bottom: 8px;
        color: #888;
        font-size: 12px;
        line-height: 20px;
      }
    `,
  ],
})
export class TenantPackageListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly packages = signal<TenantPackageRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<TenantPackageRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<TenantPackageForm>({ ...EMPTY_FORM });

  readonly menuOptions = signal<TreeOption[]>([]);
  readonly menuLoading = signal(false);
  readonly checkedMenuIds = signal<TreeValue[]>([]);
  readonly treeScroll = { type: 'virtual' as const, rowHeight: 34 };

  /** 菜单 id -> 上级 id，保存时补齐祖先，保证后端能拼出完整菜单树。 */
  private readonly menuParents = new Map<number, number>();
  private menusLoaded = false;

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
    { colKey: 'name', title: '套餐名称', width: 200 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 260 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<TenantPackageRow>>>(
          '/admin-api/system/tenant-package/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              name: this.queryName().trim(),
              ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.packages.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载租户套餐失败');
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

  async openCreate(): Promise<void> {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.checkedMenuIds.set([]);
    await this.ensureMenus();
    this.dialogVisible.set(true);
  }

  async edit(row: TenantPackageRow): Promise<void> {
    try {
      const [result] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<TenantPackageRow>>(
            '/admin-api/system/tenant-package/get',
            { params: { id: row.id } },
          ),
        ),
        this.ensureMenus(),
      ]);
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取套餐失败');
      const item = result.data;
      this.editingId.set(item.id);
      this.form.set({
        name: item.name,
        status: item.status,
        remark: item.remark ?? '',
      });
      this.checkedMenuIds.set(item.menuIds ?? []);
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取套餐失败');
    }
  }

  onMenuValueChange(value: TreeValue[]): void {
    this.checkedMenuIds.set(value);
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('套餐名称不能为空');
      return;
    }
    const menuIds = this.withAncestors(this.checkedMenuIds());
    if (!menuIds.length) {
      this.message.warning('请至少勾选一个菜单');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        name: form.name.trim(),
        status: form.status,
        remark: form.remark.trim() || undefined,
        menuIds,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/tenant-package/update'
            : '/admin-api/system/tenant-package/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新套餐' : '已新增套餐');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  async toggleStatus(row: TenantPackageRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const detail = await firstValueFrom(
        this.http.get<ApiResult<TenantPackageRow>>('/admin-api/system/tenant-package/get', {
          params: { id: row.id },
        }),
      );
      if (detail.code !== 0 || !detail.data) throw new Error(detail.msg ?? '获取套餐失败');
      const item = detail.data;
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/tenant-package/update', {
          id: item.id,
          name: item.name,
          status: nextStatus,
          remark: item.remark,
          menuIds: item.menuIds ?? [],
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '操作失败');
      this.message.success(nextStatus === 0 ? '已启用' : '已停用');
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '操作失败');
    }
  }

  askDelete(row: TenantPackageRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/tenant-package/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除套餐');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.packages().length === 1 && this.pageNo() > 1) {
        this.pageNo.update((n) => n - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  patchForm<K extends keyof TenantPackageForm>(key: K, value: TenantPackageForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  private async ensureMenus(): Promise<void> {
    if (this.menusLoaded) return;
    this.menuLoading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<MenuRow[]>>('/admin-api/system/menu/list'),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载菜单失败');
      const tree = buildTree(result.data ?? []);
      this.menuParents.clear();
      collectParents(tree, this.menuParents);
      this.menuOptions.set(toTreeOptions(tree));
      this.menusLoaded = true;
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载菜单失败');
    } finally {
      this.menuLoading.set(false);
    }
  }

  private withAncestors(ids: TreeValue[]): number[] {
    const result = new Set<number>();
    for (const id of ids) {
      let current = Number(id);
      while (current && !result.has(current)) {
        result.add(current);
        current = this.menuParents.get(current) ?? 0;
      }
    }
    return [...result];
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
