import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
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
import { ApiResult, DeptRow, OptionRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';

interface DeptTableRow extends DeptRow {
  depth: number;
}

interface SimpleUser {
  id: number;
  nickname: string;
}

interface DeptForm {
  parentId: number;
  name: string;
  sort: number;
  leaderUserId: number | null;
  phone: string;
  email: string;
  status: number;
}

const EMPTY_FORM: DeptForm = {
  parentId: 0,
  name: '',
  sort: 0,
  leaderUserId: null,
  phone: '',
  email: '',
  status: 0,
};

function flattenDepts(nodes: DeptRow[], depth = 0): DeptTableRow[] {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...(node.children?.length ? flattenDepts(node.children, depth + 1) : []),
  ]);
}

function collectDescendants(nodes: DeptRow[], targetId: number, result: Set<number>): boolean {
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
  selector: 'app-dept-list',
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
          <h2 class="page-title">部门管理</h2>
          <p class="page-subtitle">真实后端 /system/dept 接口，支持部门树的查询、新增、编辑、删除与状态切换。</p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增部门</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="部门名称"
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
        >
          <ng-template tTableCell="name" let-row>
            <span [style.paddingLeft.px]="row.depth * 20">{{ row.name }}</span>
          </ng-template>
          <ng-template tTableCell="leaderUserId" let-row>
            {{ leaderName(row.leaderUserId) }}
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
            <t-button variant="text" theme="primary" (click)="openCreateChild(row)">
              新增下级
            </t-button>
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
      [header]="editingId() ? '编辑部门' : '新增部门'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="90">
        <t-form-item label="上级部门" name="parentId">
          <t-select
            placeholder="请选择上级部门"
            [options]="parentOptions()"
            [value]="form().parentId"
            (valueChange)="patchForm('parentId', asNumber($event) ?? 0)"
          />
        </t-form-item>
        <t-form-item label="部门名称" name="name">
          <t-input
            name="name"
            placeholder="请输入部门名称"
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
        <t-form-item label="负责人" name="leaderUserId">
          <t-select
            placeholder="请选择负责人"
            clearable
            [options]="leaderOptions()"
            [value]="form().leaderUserId"
            (valueChange)="patchForm('leaderUserId', asNumber($event))"
          />
        </t-form-item>
        <t-form-item label="联系电话" name="phone">
          <t-input
            name="phone"
            placeholder="请输入联系电话"
            [ngModel]="form().phone"
            (ngModelChange)="patchForm('phone', $event)"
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
        <t-form-item label="部门状态" name="status">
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
      header="删除部门"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除部门「{{ pendingDelete()?.name }}」吗？存在子部门或用户时需先移除关联。
    </t-dialog>
  `,
})
export class DeptListComponent extends CrudPage<DeptTableRow, DeptForm> {
  /** 仅用于派生 create/update/delete 地址；部门列表实际调用 /system/dept/list 返回整棵树。 */
  protected readonly pageUrl = '/admin-api/system/dept/page';
  protected readonly entityName = '部门';

  private readonly tree = signal<DeptRow[]>([]);

  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly users = signal<SimpleUser[]>([]);
  readonly leaderOptions = computed<OptionRow[]>(() =>
    this.users().map((user) => ({ label: user.nickname, value: user.id })),
  );

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly parentOptions = computed<OptionRow[]>(() => {
    const editingId = this.editingId();
    const excluded = new Set<number>();
    if (editingId != null) collectDescendants(this.tree(), editingId, excluded);
    return [
      { label: '主类目', value: 0 },
      ...this.rows()
        .filter((row) => !excluded.has(row.id))
        .map((row) => ({
          label: `${'　'.repeat(row.depth)}${row.name}`,
          value: row.id,
        })),
    ];
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '部门名称', width: 220 },
    { colKey: 'leaderUserId', title: '负责人', width: 120 },
    { colKey: 'phone', title: '联系电话', width: 150 },
    { colKey: 'email', title: '邮箱', width: 180 },
    { colKey: 'sort', title: '排序', width: 80 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 280, fixed: 'right' },
  ];

  protected override initExtra(): void {
    void this.loadUsers();
  }

  override async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DeptRow[]>>('/admin-api/system/dept/list', {
          params: {
            name: this.queryName().trim(),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      const tree = buildTree(result.data ?? []);
      this.tree.set(tree);
      this.rows.set(flattenDepts(tree));
      this.total.set(this.rows().length);
    } catch (error) {
      this.message.error(this.errorText(error, '加载部门失败'));
    } finally {
      this.loading.set(false);
    }
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      status: this.queryStatus(),
    };
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryStatus.set(null);
  }

  override emptyForm(): DeptForm {
    return { ...EMPTY_FORM };
  }

  toForm(dept: DeptRow): DeptForm {
    return {
      parentId: dept.parentId ?? 0,
      name: dept.name,
      sort: dept.sort ?? 0,
      leaderUserId: dept.leaderUserId ?? null,
      phone: dept.phone ?? '',
      email: dept.email ?? '',
      status: dept.status ?? 0,
    };
  }

  protected override toPayload(form: DeptForm): Record<string, unknown> {
    return {
      parentId: form.parentId,
      name: form.name.trim(),
      sort: Number(form.sort) || 0,
      leaderUserId: form.leaderUserId ?? undefined,
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      status: form.status,
    };
  }

  protected override validateForm(form: DeptForm): string | null {
    if (!form.name.trim()) return '部门名称不能为空';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return '邮箱格式不正确';
    }
    if (form.phone && !/^[0-9-]{6,20}$/.test(form.phone.trim())) {
      return '联系电话格式不正确';
    }
    return null;
  }

  override openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM, sort: this.nextSort(0) });
    this.dialogVisible.set(true);
  }

  openCreateChild(row: DeptRow): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM, parentId: row.id, sort: this.nextSort(row.id) });
    this.dialogVisible.set(true);
  }

  async toggleStatus(row: DeptRow): Promise<void> {
    const nextStatus = row.status === 0 ? 1 : 0;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/system/dept/update', {
          id: row.id,
          parentId: row.parentId,
          name: row.name,
          sort: row.sort,
          leaderUserId: row.leaderUserId,
          phone: row.phone,
          email: row.email,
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

  onSortChange(value: string | number): void {
    this.patchForm('sort', Number(value) || 0);
  }

  leaderName(leaderUserId?: number): string {
    if (leaderUserId == null) return '-';
    return this.users().find((user) => user.id === leaderUserId)?.nickname ?? `用户 ${leaderUserId}`;
  }

  private async loadUsers(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<SimpleUser[]>>('/admin-api/system/user/simple-list'),
      );
      if (result.code === 0) this.users.set(result.data ?? []);
    } catch {
      // 负责人下拉是辅助信息，加载失败不阻塞部门列表。
    }
  }

  private nextSort(parentId: number): number {
    const siblings = this.rows().filter((row) => row.parentId === parentId);
    return siblings.reduce((max, row) => Math.max(max, row.sort ?? 0), 0) + 1;
  }
}
