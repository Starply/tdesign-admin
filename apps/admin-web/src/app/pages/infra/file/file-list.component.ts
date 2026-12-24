import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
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
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn, TablePageChangeEvent } from '@tdesign-ng/components';

import { ApiResult, FileRow, PageResult } from '../../../core/models';

@Component({
  selector: 'app-infra-file-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TTag, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">文件列表</h2>
          <p class="page-subtitle">
            真实后端 /infra/file 接口，上传与删除文件（走当前主文件配置）。
          </p>
        </div>
        <div class="toolbar">
          <input
            #fileInput
            type="file"
            hidden
            (change)="onFilePicked($event)"
          />
          <t-button theme="primary" [loading]="uploading()" (click)="pickFile()">
            上传文件
          </t-button>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 260px;"
            placeholder="文件路径"
            [ngModel]="queryPath()"
            (ngModelChange)="queryPath.set($event)"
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
          maxHeight="calc(100vh - 400px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="type" let-row>
            <t-tag theme="primary" variant="light">{{ row.type || '未知' }}</t-tag>
          </ng-template>
          <ng-template tTableCell="size" let-row>
            {{ formatSize(row.size) }}
          </ng-template>
          <ng-template tTableCell="url" let-row>
            <a class="link" [href]="row.url" target="_blank" rel="noopener">{{ row.url }}</a>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除文件"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除文件「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
  styles: [
    `
      .link {
        display: inline-block;
        max-width: 360px;
        overflow: hidden;
        color: #0052d9;
        text-overflow: ellipsis;
        vertical-align: middle;
        white-space: nowrap;
      }
    `,
  ],
})
export class InfraFileListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  readonly rows = signal<FileRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);
  readonly uploading = signal(false);

  readonly queryPath = signal('');

  readonly deleteVisible = signal(false);
  readonly pendingDelete = signal<FileRow | null>(null);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'id', title: '文件编号', width: 210, ellipsis: true },
    { colKey: 'name', title: '文件名', width: 220, ellipsis: true },
    { colKey: 'path', title: '文件路径', width: 240, ellipsis: true },
    { colKey: 'type', title: '文件类型', width: 120 },
    { colKey: 'size', title: '大小', width: 100 },
    { colKey: 'url', title: '访问地址', width: 380 },
    { colKey: 'createTime', title: '上传时间', width: 170 },
    { colKey: 'op', title: '操作', width: 90, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<FileRow>>>('/admin-api/infra/file/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            path: this.queryPath().trim(),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载文件列表失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryPath.set('');
    this.pageNo.set(1);
    void this.load();
  }

  pickFile(): void {
    this.fileInput().nativeElement.click();
  }

  async onFilePicked(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploading.set(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const result = await firstValueFrom(
        this.http.post<ApiResult<string>>('/admin-api/infra/file/upload', body),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '上传失败');
      this.message.success(`上传成功：${result.data}`);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '上传文件失败');
    } finally {
      this.uploading.set(false);
      input.value = '';
    }
  }

  formatSize(size?: number): string {
    if (size == null) return '-';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / 1024 / 1024).toFixed(2)} MB`;
  }

  askDelete(row: FileRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/file/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('文件已删除');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除文件失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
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
