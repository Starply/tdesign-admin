import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
} from '@tdesign-ng/components';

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
            (valueChange)="onQueryStatusChange($event)"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ tableRows().length }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="tableRows()"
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
            (valueChange)="onParentChange($event)"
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
            (valueChange)="onLeaderChange($event)"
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
            (valueChange)="onFormStatusChange($event)"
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
export class DeptListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly depts = signal<DeptRow[]>([]);
  readonly tableRows = computed(() => flattenDepts(this.depts()));
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly users = signal<SimpleUser[]>([]);
  readonly leaderOptions = computed<OptionRow[]>(() =>
    this.users().map((user) => ({ label: user.nickname, value: user.id })),
  );

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<DeptRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<DeptForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '正常', value: 0 },
    { label: '停用', value: 1 },
  ];

  readonly parentOptions = computed<OptionRow[]>(() => {
    const editingId = this.editingId();
    const excluded = new Set<number>();
    if (editingId != null) collectDescendants(this.depts(), editingId, excluded);
    return [
      { label: '主类目', value: 0 },
      ...flattenDepts(this.depts())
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

  ngOnInit(): void {
    void this.load();
    void this.loadUsers();
  }

  async load(): Promise<void> {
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
      this.depts.set(buildTree(result.data ?? []));
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载部门失败');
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
    this.form.set({ ...EMPTY_FORM, sort: this.nextSort(0) });
    this.dialogVisible.set(true);
  }

  openCreateChild(row: DeptRow): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM, parentId: row.id, sort: this.nextSort(row.id) });
    this.dialogVisible.set(true);
  }

  async edit(row: DeptRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DeptRow>>('/admin-api/system/dept/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取部门失败');
      const dept = result.data;
      this.editingId.set(dept.id);
      this.form.set({
        parentId: dept.parentId ?? 0,
        name: dept.name,
        sort: dept.sort ?? 0,
        leaderUserId: dept.leaderUserId ?? null,
        phone: dept.phone ?? '',
        email: dept.email ?? '',
        status: dept.status ?? 0,
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取部门失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('部门名称不能为空');
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      this.message.warning('邮箱格式不正确');
      return;
    }
    if (form.phone && !/^[0-9-]{6,20}$/.test(form.phone.trim())) {
      this.message.warning('联系电话格式不正确');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        parentId: form.parentId,
        name: form.name.trim(),
        sort: Number(form.sort) || 0,
        leaderUserId: form.leaderUserId ?? undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        status: form.status,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/dept/update'
            : '/admin-api/system/dept/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新部门' : '已新增部门');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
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
      this.message.error(error instanceof Error ? error.message : '操作失败');
    }
  }

  askDelete(row: DeptRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/dept/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除部门');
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

  onLeaderChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('leaderUserId', single == null || single === '' ? null : Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', single == null || single === '' ? 0 : Number(single));
  }

  onSortChange(value: string): void {
    this.patchForm('sort', Number(value) || 0);
  }

  patchForm<K extends keyof DeptForm>(key: K, value: DeptForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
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
    const siblings = flattenDepts(this.depts()).filter((row) => row.parentId === parentId);
    return siblings.reduce((max, row) => Math.max(max, row.sort ?? 0), 0) + 1;
  }
}
