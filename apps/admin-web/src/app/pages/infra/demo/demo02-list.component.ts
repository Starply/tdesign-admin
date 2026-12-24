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
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
  TableTreeConfig,
} from '@tdesign-ng/components';

import { ApiResult, Demo02CategoryRow } from '../../../core/models';
import { buildTree } from '../../../core/tree.util';

interface Demo02Form {
  name: string;
  parentId: number;
}

const EMPTY_FORM: Demo02Form = { name: '', parentId: 0 };

@Component({
  selector: 'app-infra-demo02-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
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
          <h2 class="page-title">树表（增删改查）</h2>
          <p class="page-subtitle">
            真实后端 /infra/demo02-category 接口，前端按 parentId 组装树后交给表格渲染。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增分类</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="分类名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 个分类</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          maxHeight="calc(100vh - 400px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [tree]="treeConfig"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="openCreate(row)">新增下级</t-button>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑分类' : '新增分类'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="600"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="100">
        <t-form-item label="上级分类" name="parentId">
          <t-select
            [options]="parentOptions()"
            [value]="form().parentId"
            (valueChange)="onParentChange($event)"
          />
        </t-form-item>
        <t-form-item label="分类名称" name="name">
          <t-input
            name="name"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除分类"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除分类「{{ pendingDelete()?.name }}」吗？存在下级分类时后端会拒绝删除。
    </t-dialog>
  `,
})
export class InfraDemo02ListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly allRows = signal<Demo02CategoryRow[]>([]);
  readonly loading = signal(false);
  readonly pageNo = signal(1);
  readonly pageSize = signal(50);
  readonly queryName = signal('');

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<Demo02CategoryRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<Demo02Form>({ ...EMPTY_FORM });

  readonly treeConfig: TableTreeConfig = { childrenKey: 'children' };

  private readonly filteredRows = computed(() => {
    const keyword = this.queryName().trim().toLowerCase();
    if (!keyword) return this.allRows();
    return this.allRows().filter((row) => row.name?.toLowerCase().includes(keyword));
  });

  readonly total = computed(() => this.filteredRows().length);

  readonly rows = computed(() => buildTree(this.filteredRows()));

  /** 上级分类选项：根节点 + 全部分类（编辑时排除自身与后代）。 */
  readonly parentOptions = computed(() => {
    const editingId = this.editingId();
    const excluded = new Set<number>();
    if (editingId != null) {
      const walk = (nodes: Demo02CategoryRow[]) => {
        for (const node of nodes) {
          excluded.add(node.id);
          if (node.children?.length) walk(node.children);
        }
      };
      const find = (nodes: Demo02CategoryRow[]): Demo02CategoryRow | undefined => {
        for (const node of nodes) {
          if (node.id === editingId) return node;
          const child = node.children ? find(node.children) : undefined;
          if (child) return child;
        }
        return undefined;
      };
      const target = find(this.rows());
      if (target) walk([target]);
    }
    return [
      { label: '根分类', value: 0 },
      ...this.allRows()
        .filter((row) => !excluded.has(row.id))
        .map((row) => ({ label: row.name, value: row.id })),
    ];
  });

  readonly pagination = computed(() => ({
    current: 1,
    pageSize: this.pageSize(),
    total: this.total(),
    showJumper: false,
  }));

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '分类名称', width: 300 },
    { colKey: 'id', title: '编号', width: 100 },
    { colKey: 'parentId', title: '上级编号', width: 120 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 240, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<Demo02CategoryRow[]>>('/admin-api/infra/demo02-category/list', {
          params: { name: '' },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.allRows.set(result.data ?? []);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载分类失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
  }

  reset(): void {
    this.queryName.set('');
  }

  onParentChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('parentId', single == null || single === '' ? 0 : Number(single));
  }

  patchForm<K extends keyof Demo02Form>(key: K, value: Demo02Form[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  openCreate(parent?: Demo02CategoryRow): void {
    this.editingId.set(null);
    this.form.set({ name: '', parentId: parent?.id ?? 0 });
    this.dialogVisible.set(true);
  }

  edit(row: Demo02CategoryRow): void {
    this.editingId.set(row.id);
    this.form.set({ name: row.name ?? '', parentId: row.parentId ?? 0 });
    this.dialogVisible.set(true);
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('分类名称不能为空');
      return;
    }
    this.saving.set(true);
    try {
      const payload = {
        name: form.name.trim(),
        parentId: form.parentId,
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>('/admin-api/infra/demo02-category/update', payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>('/admin-api/infra/demo02-category/create', payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '分类已更新' : '分类已创建');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存分类失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: Demo02CategoryRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/demo02-category/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('分类已删除');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除分类失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
  }
}
