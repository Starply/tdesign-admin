import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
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
} from '@tdesign-ng/components';
import type { TableColumn, TableTreeConfig } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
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
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 个分类</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          [height]="tableHeight"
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
            (valueChange)="patchForm('parentId', asNumber($event) ?? 0)"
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
export class InfraDemo02ListComponent extends CrudPage<Demo02CategoryRow, Demo02Form> {
  /**
   * 后端只提供 /list（无 /page），前端一次性拉取后按关键字过滤并组装树。
   * 因此 pageUrl 仅作占位，增删改 URL 通过 getter 覆盖。
   */
  protected readonly pageUrl = '/admin-api/infra/demo02-category/list';
  protected readonly entityName = '分类';

  readonly allRows = signal<Demo02CategoryRow[]>([]);
  readonly queryName = signal('');

  readonly treeConfig: TableTreeConfig = { childrenKey: 'children' };

  private readonly filteredRows = computed(() => {
    const keyword = this.queryName().trim().toLowerCase();
    if (!keyword) return this.allRows();
    return this.allRows().filter((row) => row.name?.toLowerCase().includes(keyword));
  });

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

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '分类名称', width: 300 },
    { colKey: 'id', title: '编号', width: 100 },
    { colKey: 'parentId', title: '上级编号', width: 120 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 240, fixed: 'right' },
  ];

  protected override get createUrl(): string {
    return '/admin-api/infra/demo02-category/create';
  }

  protected override get updateUrl(): string {
    return '/admin-api/infra/demo02-category/update';
  }

  protected override get deleteUrl(): string {
    return '/admin-api/infra/demo02-category/delete';
  }

  override emptyForm(): Demo02Form {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {};
  }

  toForm(row: Demo02CategoryRow): Demo02Form {
    return { name: row.name ?? '', parentId: row.parentId ?? 0 };
  }

  protected override toPayload(form: Demo02Form): Record<string, unknown> {
    return { name: form.name.trim(), parentId: form.parentId };
  }

  protected override validateForm(form: Demo02Form): string | null {
    return form.name.trim() ? null : '分类名称不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/infra/demo02-category/export-excel', '示例分类.xlsx');
  }

  protected override async fetchDetail(row: Demo02CategoryRow): Promise<Demo02CategoryRow> {
    return row;
  }

  override openCreate(parent?: Demo02CategoryRow): void {
    this.editingId.set(null);
    this.form.set({ name: '', parentId: parent?.id ?? 0 });
    this.dialogVisible.set(true);
  }

  override async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<Demo02CategoryRow[]>>(
          '/admin-api/infra/demo02-category/list',
          { params: { name: '' } },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.allRows.set(result.data ?? []);
      this.refreshRows();
    } catch (error) {
      this.message.error(this.errorText(error, '加载分类失败'));
    } finally {
      this.loading.set(false);
    }
  }

  override search(): void {
    this.pageNo.set(1);
    this.refreshRows();
  }

  override reset(): void {
    this.resetQuery();
    this.pageNo.set(1);
    this.refreshRows();
  }

  override onPageChange(event: { pageInfo: { current: number; pageSize: number } }): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    this.refreshRows();
  }

  private refreshRows(): void {
    const list = this.filteredRows();
    this.rows.set(buildTree(list));
    this.total.set(list.length);
    this.pagination.set({
      current: 1,
      pageSize: this.pageSize(),
      total: list.length,
      showJumper: false,
    });
  }
}
