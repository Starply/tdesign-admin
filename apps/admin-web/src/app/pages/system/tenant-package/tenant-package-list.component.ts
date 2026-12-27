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
  TTree,
} from '@tdesign-ng/components';
import type { TableColumn, TreeOption, TreeValue } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, MenuRow, TenantPackageRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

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
    BatchDeleteDialogComponent,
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
            (valueChange)="queryStatus.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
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
      .menu-tree {
        width: 100%;
        border: 1px solid var(--app-card-border);
        border-radius: 3px;
        padding: 8px;
      }

      .menu-tree__toolbar {
        margin-bottom: 8px;
        color: var(--app-text-secondary);
        font-size: 12px;
        line-height: 20px;
      }
    `,
  ],
})
export class TenantPackageListComponent extends CrudPage<TenantPackageRow, TenantPackageForm> {
  protected readonly pageUrl = '/admin-api/system/tenant-package/page';
  protected readonly entityName = '套餐';

  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);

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

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'name', title: '套餐名称', width: 200 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 260 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 200, fixed: 'right' },
  ];

  override emptyForm(): TenantPackageForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(item: TenantPackageRow): TenantPackageForm {
    return {
      name: item.name,
      status: item.status,
      remark: item.remark ?? '',
    };
  }

  protected override toPayload(form: TenantPackageForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      status: form.status,
      remark: form.remark.trim() || undefined,
      menuIds: this.withAncestors(this.checkedMenuIds()),
    };
  }

  protected override validateForm(form: TenantPackageForm): string | null {
    if (!form.name.trim()) return '套餐名称不能为空';
    if (!this.checkedMenuIds().length) return '请至少勾选一个菜单';
    return null;
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryStatus.set(null);
  }

  override openCreate(): void {
    this.checkedMenuIds.set([]);
    void this.ensureMenus().then(() => super.openCreate());
  }

  override async edit(row: TenantPackageRow): Promise<void> {
    await this.ensureMenus();
    await super.edit(row);
  }

  protected override async fetchDetail(row: TenantPackageRow): Promise<TenantPackageRow> {
    const detail = await super.fetchDetail(row);
    this.checkedMenuIds.set(detail.menuIds ?? []);
    return detail;
  }

  onMenuValueChange(value: TreeValue[]): void {
    this.checkedMenuIds.set(value);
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
      this.message.error(this.errorText(error, '操作失败'));
    }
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
      this.message.error(this.errorText(error, '加载菜单失败'));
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
}
