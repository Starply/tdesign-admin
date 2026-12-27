import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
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
  TSwitch,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  SwitchValue,
  TableColumn,
  TableTreeConfig,
} from '@tdesign-ng/components';

import { ApiResult, MenuRow, OptionRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';

interface MenuTableRow extends MenuRow {
  depth: number;
}

interface MenuForm {
  parentId: number;
  type: number;
  name: string;
  sort: number;
  path: string;
  component: string;
  componentName: string;
  permission: string;
  icon: string;
  visible: boolean;
  status: number;
  keepAlive: boolean;
}

const EMPTY_FORM: MenuForm = {
  parentId: 0,
  type: 2,
  name: '',
  sort: 0,
  path: '',
  component: '',
  componentName: '',
  permission: '',
  icon: '',
  visible: true,
  status: 0,
  keepAlive: false,
};

/** 把后端菜单树拍平，用缩进模拟树形表格（tdesign-ng 表格暂不支持 tree 数据）。 */
function flattenMenus(nodes: MenuRow[], depth = 0): MenuTableRow[] {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...(node.children?.length ? flattenMenus(node.children, depth + 1) : []),
  ]);
}

function collectDescendants(nodes: MenuRow[], targetId: number, result: Set<number>): boolean {
  let matched = false;
  for (const node of nodes) {
    const childMatched = node.children?.length
      ? collectDescendants(node.children, targetId, result)
      : false;
    if (node.id === targetId || childMatched) {
      result.add(node.id);
      matched = true;
    }
  }
  return matched;
}

@Component({
  selector: 'app-menu-list',
  imports: [
    FormsModule,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TForm,
    TFormItem,
    TInput,
    TSelect,
    TSwitch,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">菜单管理</h2>
          <p class="page-subtitle">
            真实后端 /system/menu 接口，支持目录 / 菜单 / 按钮三类节点的维护。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增菜单</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="菜单名称"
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
          <span class="page-subtitle">共 {{ menuCount() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="menus()"
          [columns]="columns"
          [loading]="loading()"
          [tree]="treeConfig"
        >
          <ng-template tTableCell="type" let-row>
            <t-tag [theme]="typeTheme(row.type)" variant="light">{{ typeText(row.type) }}</t-tag>
          </ng-template>
          <ng-template tTableCell="visible" let-row>
            <t-tag [theme]="row.visible ? 'success' : 'default'" variant="light">
              {{ row.visible ? '显示' : '隐藏' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '正常' : '停用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="op" let-row>
            @if (row.type !== 3) {
              <t-button variant="text" theme="primary" (click)="openCreateChild(row)">
                新增下级
              </t-button>
            }
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑菜单' : '新增菜单'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="96">
        <t-form-item label="上级菜单" name="parentId">
          <t-select
            placeholder="请选择上级菜单"
            [options]="parentOptions()"
            [value]="form().parentId"
            (valueChange)="onParentChange($event)"
          />
        </t-form-item>
        <t-form-item label="菜单类型" name="type">
          <t-select
            [options]="typeOptions"
            [value]="form().type"
            (valueChange)="onTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="菜单名称" name="name">
          <t-input
            name="name"
            placeholder="请输入菜单名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="显示排序" name="sort">
          <t-input
            name="sort"
            type="number"
            [ngModel]="form().sort"
            (ngModelChange)="onSortChange($event)"
          />
        </t-form-item>
        @if (form().type !== 3) {
          <t-form-item label="路由地址" name="path">
            <t-input
              name="path"
              placeholder="如 system/menu"
              [ngModel]="form().path"
              (ngModelChange)="patchForm('path', $event)"
            />
          </t-form-item>
        }
        @if (form().type === 2) {
          <t-form-item label="组件路径" name="component">
            <t-input
              name="component"
              placeholder="如 system/menu/index"
              [ngModel]="form().component"
              (ngModelChange)="patchForm('component', $event)"
            />
          </t-form-item>
          <t-form-item label="组件名称" name="componentName">
            <t-input
              name="componentName"
              placeholder="用于 keepAlive，需与组件 name 一致"
              [ngModel]="form().componentName"
              (ngModelChange)="patchForm('componentName', $event)"
            />
          </t-form-item>
        }
        @if (form().type !== 1) {
          <t-form-item label="权限标识" name="permission">
            <t-input
              name="permission"
              placeholder="如 system:menu:create"
              [ngModel]="form().permission"
              (ngModelChange)="patchForm('permission', $event)"
            />
          </t-form-item>
        }
        @if (form().type !== 3) {
          <t-form-item label="菜单图标" name="icon">
            <t-input
              name="icon"
              placeholder="TDesign 图标名，如 setting"
              [ngModel]="form().icon"
              (ngModelChange)="patchForm('icon', $event)"
            />
          </t-form-item>
          <t-form-item label="显示状态" name="visible">
            <t-switch
              [value]="form().visible"
              (valueChange)="onVisibleChange($event)"
            />
          </t-form-item>
        }
        <t-form-item label="菜单状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="onFormStatusChange($event)"
          />
        </t-form-item>
        @if (form().type === 2) {
          <t-form-item label="是否缓存" name="keepAlive">
            <t-switch
              [value]="form().keepAlive"
              (valueChange)="onKeepAliveChange($event)"
            />
          </t-form-item>
        }
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除菜单"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除菜单「{{ pendingDelete()?.name }}」吗？存在子菜单时需先删除子节点。
    </t-dialog>
  `,
})
export class MenuListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly menus = signal<MenuRow[]>([]);
  readonly menuCount = computed(() => flattenMenus(this.menus()).length);
  readonly treeConfig: TableTreeConfig = { childrenKey: 'children' };
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<MenuRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<MenuForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];
  readonly typeOptions = [
    { label: '目录', value: 1 },
    { label: '菜单', value: 2 },
    { label: '按钮', value: 3 },
  ];

  readonly parentOptions = computed<OptionRow[]>(() => {
    const editingId = this.editingId();
    const excluded = new Set<number>();
    if (editingId != null) collectDescendants(this.menus(), editingId, excluded);
    return [
      { label: '主类目', value: 0 },
      ...flattenMenus(this.menus())
        .filter((row) => !excluded.has(row.id))
        .map((row) => ({
          label: `${'　'.repeat(row.depth)}${row.name}`,
          value: row.id,
        })),
    ];
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '菜单名称', width: 220 },
    { colKey: 'type', title: '类型', width: 90 },
    { colKey: 'path', title: '路由地址', width: 160 },
    { colKey: 'component', title: '组件路径', width: 200 },
    { colKey: 'permission', title: '权限标识', width: 180 },
    { colKey: 'sort', title: '排序', width: 80 },
    { colKey: 'visible', title: '显示', width: 90 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'op', title: '操作', width: 240, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<MenuRow[]>>('/admin-api/system/menu/list', {
          params: {
            name: this.queryName().trim(),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.menus.set(buildTree(result.data ?? []));
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载菜单失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    void this.load();
  }

  reset(): void {
    this.queryName.set('');
    this.queryStatus.set(null);
    void this.load();
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM, parentId: 0, type: 1, sort: this.nextSort(0) });
    this.dialogVisible.set(true);
  }

  openCreateChild(row: MenuRow): void {
    this.editingId.set(null);
    this.form.set({
      ...EMPTY_FORM,
      parentId: row.id,
      type: row.type === 1 ? 2 : 3,
      sort: this.nextSort(row.id),
    });
    this.dialogVisible.set(true);
  }

  async edit(row: MenuRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<MenuRow>>('/admin-api/system/menu/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取菜单失败');
      const menu = result.data;
      this.editingId.set(menu.id);
      this.form.set({
        parentId: menu.parentId ?? 0,
        type: menu.type ?? 2,
        name: menu.name,
        sort: menu.sort ?? 0,
        path: menu.path ?? '',
        component: menu.component ?? '',
        componentName: menu.componentName ?? '',
        permission: menu.permission ?? '',
        icon: menu.icon ?? '',
        visible: menu.visible ?? true,
        status: menu.status ?? 0,
        keepAlive: menu.keepAlive ?? false,
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取菜单失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('菜单名称不能为空');
      return;
    }
    if (form.type !== 3 && !form.path.trim()) {
      this.message.warning('目录和菜单的路由地址不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        parentId: form.parentId,
        type: form.type,
        name: form.name.trim(),
        sort: Number(form.sort) || 0,
        path: form.type === 3 ? undefined : form.path.trim() || undefined,
        component: form.type === 2 ? form.component.trim() || undefined : undefined,
        componentName: form.type === 2 ? form.componentName.trim() || undefined : undefined,
        permission: form.type === 1 ? undefined : form.permission.trim() || undefined,
        icon: form.type === 3 ? undefined : form.icon.trim() || undefined,
        visible: form.type === 3 ? true : form.visible,
        status: form.status,
        keepAlive: form.type === 2 ? form.keepAlive : false,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/menu/update'
            : '/admin-api/system/menu/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新菜单' : '已新增菜单');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: MenuRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/menu/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除菜单');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  onParentChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('parentId', single == null || single === '' ? 0 : Number(single));
  }

  onTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('type', single == null || single === '' ? 2 : Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', single == null || single === '' ? 0 : Number(single));
  }

  onVisibleChange(value: SwitchValue): void {
    this.patchForm('visible', Boolean(value));
  }

  onKeepAliveChange(value: SwitchValue): void {
    this.patchForm('keepAlive', Boolean(value));
  }

  onSortChange(value: string): void {
    this.patchForm('sort', Number(value) || 0);
  }

  patchForm<K extends keyof MenuForm>(key: K, value: MenuForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  typeText(type: number): string {
    return type === 1 ? '目录' : type === 2 ? '菜单' : '按钮';
  }

  typeTheme(type: number): 'primary' | 'success' | 'warning' {
    return type === 1 ? 'primary' : type === 2 ? 'success' : 'warning';
  }

  /** 同级节点最大排序 + 1，减少手工调整。 */
  private nextSort(parentId: number): number {
    const siblings = flattenMenus(this.menus()).filter((row) => row.parentId === parentId);
    return siblings.reduce((max, row) => Math.max(max, row.sort ?? 0), 0) + 1;
  }
}
