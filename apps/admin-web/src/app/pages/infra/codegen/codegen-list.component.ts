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
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import {
  ApiResult,
  CodegenColumnRow,
  CodegenDbTableRow,
  CodegenPreviewFile,
  CodegenTableRow,
  PageResult,
} from '../../../core/models';

interface CodegenDetail {
  table: CodegenTableRow;
  columns: CodegenColumnRow[];
}

const DB_DATASOURCE_ID = 0;

@Component({
  selector: 'app-infra-codegen-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TInput,
    TSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">代码生成</h2>
          <p class="page-subtitle">
            真实后端 /infra/codegen 接口，从数据库表导入配置并预览生成代码。
          </p>
        </div>
        <t-button theme="primary" (click)="openImport()">导入表结构</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 220px;"
            placeholder="表名称"
            [ngModel]="queryTableName()"
            (ngModelChange)="queryTableName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 220px;"
            placeholder="表描述"
            [ngModel]="queryTableComment()"
            (ngModelChange)="queryTableComment.set($event)"
            (enter)="search()"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="tableName" let-row>
            <b>{{ row.tableName }}</b>
            <div class="sub">{{ row.tableComment || '-' }}</div>
          </ng-template>
          <ng-template tTableCell="scene" let-row>
            <t-tag theme="primary" variant="light">{{ sceneLabel(row.scene) }}</t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="showDetail(row)">详情</t-button>
            <t-button variant="text" theme="primary" (click)="preview(row)">预览</t-button>
            <t-button variant="text" theme="primary" (click)="askSync(row)">同步</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="importVisible()"
      header="导入数据库表"
      [footer]="false"
      [width]="820"
      (visibleChange)="importVisible.set($event)"
    >
      <div class="toolbar">
        <t-input
          style="width: 240px;"
          placeholder="表名关键字"
          [ngModel]="dbKeyword()"
          (ngModelChange)="dbKeyword.set($event)"
          (enter)="loadDbTables()"
        />
        <t-button theme="primary" [loading]="dbLoading()" (click)="loadDbTables()">搜索</t-button>
        <span class="spacer"></span>
        <span class="page-subtitle">数据源：主库（id=0）</span>
      </div>
      <div class="stat-card" style="padding: 0; margin-top: 12px;">
        <t-table rowKey="name" [data]="dbTables()" [columns]="dbColumns" [loading]="dbLoading()">
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="importTable(row)">导入</t-button>
          </ng-template>
        </t-table>
      </div>
    </t-dialog>

    <t-dialog
      [visible]="detailVisible()"
      header="代码生成配置"
      [footer]="false"
      [width]="900"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (detail(); as data) {
        <div class="grid">
          <div><span>表名</span><b>{{ data.table.tableName }}</b></div>
          <div><span>表描述</span><b>{{ data.table.tableComment || '-' }}</b></div>
          <div><span>实体类</span><b>{{ data.table.className || '-' }}</b></div>
          <div><span>模块名</span><b>{{ data.table.moduleName || '-' }}</b></div>
          <div><span>业务名</span><b>{{ data.table.businessName || '-' }}</b></div>
          <div><span>作者</span><b>{{ data.table.author || '-' }}</b></div>
        </div>
        <div class="stat-card" style="padding: 0; margin-top: 12px;">
          <t-table rowKey="id" [data]="data.columns" [columns]="columnColumns">
            <ng-template tTableCell="primaryKey" let-row>
              <t-tag [theme]="row.primaryKey ? 'warning' : 'default'" variant="light">
                {{ row.primaryKey ? '主键' : '普通' }}
              </t-tag>
            </ng-template>
            <ng-template tTableCell="nullable" let-row>
              {{ row.nullable ? '可空' : '必填' }}
            </ng-template>
          </t-table>
        </div>
      }
    </t-dialog>

    <t-dialog
      [visible]="previewVisible()"
      header="生成代码预览"
      [footer]="false"
      [width]="980"
      (visibleChange)="previewVisible.set($event)"
    >
      <t-select
        style="width: 100%;"
        placeholder="选择文件"
        [options]="previewOptions()"
        [value]="previewPath()"
        (valueChange)="onPreviewPathChange($event)"
      />
      <pre class="preview">{{ previewCode() }}</pre>
    </t-dialog>

    <t-dialog
      [visible]="syncVisible()"
      header="同步表结构"
      [confirmBtn]="'同步'"
      (visibleChange)="syncVisible.set($event)"
      (confirm)="confirmSync()"
    >
      确认从数据库重新同步表「{{ pendingRow()?.tableName }}」的字段配置吗？
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除代码生成配置"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除「{{ pendingRow()?.tableName }}」的代码生成配置吗？不会删除数据库表。
    </t-dialog>
  `,
  styles: [
    `
      .sub {
        color: var(--app-text-placeholder);
        font-size: 12px;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        font-size: 13px;
      }

      .grid span {
        margin-right: 8px;
        color: #888;
      }

      .preview {
        max-height: 520px;
        margin: 12px 0 0;
        padding: 16px;
        overflow: auto;
        border-radius: 6px;
        background: var(--app-bg);
        font-size: 12px;
        line-height: 1.6;
        white-space: pre-wrap;
        word-break: break-all;
      }
    `,
  ],
})
export class InfraCodegenListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<CodegenTableRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);
  readonly queryTableName = signal('');
  readonly queryTableComment = signal('');

  readonly importVisible = signal(false);
  readonly dbTables = signal<CodegenDbTableRow[]>([]);
  readonly dbKeyword = signal('');
  readonly dbLoading = signal(false);

  readonly detailVisible = signal(false);
  readonly detail = signal<CodegenDetail | null>(null);

  readonly previewVisible = signal(false);
  readonly previewFiles = signal<CodegenPreviewFile[]>([]);
  readonly previewPath = signal('');
  readonly previewCode = signal('');

  readonly syncVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly pendingRow = signal<CodegenTableRow | null>(null);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'id', title: '编号', width: 80 },
    { colKey: 'tableName', title: '表名称', width: 300 },
    { colKey: 'className', title: '实体类', width: 220 },
    { colKey: 'moduleName', title: '模块名', width: 120 },
    { colKey: 'businessName', title: '业务名', width: 140 },
    { colKey: 'scene', title: '场景', width: 90 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 240, fixed: 'right' },
  ];

  readonly dbColumns: TableColumn[] = [
    { colKey: 'name', title: '表名', width: 360 },
    { colKey: 'comment', title: '表描述', width: 360 },
    { colKey: 'op', title: '操作', width: 100 },
  ];

  readonly columnColumns: TableColumn[] = [
    { colKey: 'columnName', title: '字段名', width: 200 },
    { colKey: 'dataType', title: '数据类型', width: 130 },
    { colKey: 'columnComment', title: '字段描述', width: 220 },
    { colKey: 'javaField', title: 'Java 属性', width: 180 },
    { colKey: 'javaType', title: 'Java 类型', width: 150 },
    { colKey: 'primaryKey', title: '主键', width: 90 },
    { colKey: 'nullable', title: '空值', width: 90 },
  ];

  readonly previewOptions = signal<{ label: string; value: string }[]>([]);

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<CodegenTableRow>>>('/admin-api/infra/codegen/table/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            tableName: this.queryTableName().trim(),
            tableComment: this.queryTableComment().trim(),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.pagination.set({
        current: this.pageNo(),
        pageSize: this.pageSize(),
        total: this.total(),
        showJumper: true,
      });
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载代码生成配置失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryTableName.set('');
    this.queryTableComment.set('');
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  sceneLabel(scene?: number): string {
    if (scene === 1) return '单表';
    if (scene === 2) return '树表';
    if (scene === 3) return '主子表';
    return '未知';
  }

  openImport(): void {
    this.importVisible.set(true);
    void this.loadDbTables();
  }

  async loadDbTables(): Promise<void> {
    this.dbLoading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<CodegenDbTableRow[]>>('/admin-api/infra/codegen/db/table/list', {
          params: { dataSourceConfigId: DB_DATASOURCE_ID, name: this.dbKeyword().trim() },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.dbTables.set(result.data ?? []);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '读取数据库表失败');
    } finally {
      this.dbLoading.set(false);
    }
  }

  async importTable(row: CodegenDbTableRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<number[]>>('/admin-api/infra/codegen/create-list', {
          dataSourceConfigId: DB_DATASOURCE_ID,
          tableNames: [row.name],
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '导入失败');
      this.message.success(`表「${row.name}」已导入`);
      this.importVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '导入表结构失败');
    }
  }

  async showDetail(row: CodegenTableRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<CodegenDetail>>('/admin-api/infra/codegen/detail', {
          params: { tableId: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.detail.set(result.data);
      this.detailVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载表配置失败');
    }
  }

  async preview(row: CodegenTableRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<CodegenPreviewFile[]>>('/admin-api/infra/codegen/preview', {
          params: { tableId: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '预览失败');
      const files = result.data ?? [];
      this.previewFiles.set(files);
      this.previewOptions.set(files.map((file) => ({ label: file.filePath, value: file.filePath })));
      const first = files[0];
      this.previewPath.set(first?.filePath ?? '');
      this.previewCode.set(first?.code ?? '');
      this.previewVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '预览生成代码失败');
    }
  }

  onPreviewPathChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    const path = single == null ? '' : String(single);
    this.previewPath.set(path);
    this.previewCode.set(this.previewFiles().find((file) => file.filePath === path)?.code ?? '');
  }

  askSync(row: CodegenTableRow): void {
    this.pendingRow.set(row);
    this.syncVisible.set(true);
  }

  async confirmSync(): Promise<void> {
    const row = this.pendingRow();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/infra/codegen/sync-from-db', null, {
          params: { tableId: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '同步失败');
      this.message.success('表结构已同步');
      this.syncVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '同步表结构失败');
    }
  }

  askDelete(row: CodegenTableRow): void {
    this.pendingRow.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingRow();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/codegen/delete', {
          params: { tableId: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('代码生成配置已删除');
      this.deleteVisible.set(false);
      this.pendingRow.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除代码生成配置失败');
    }
  }
}
