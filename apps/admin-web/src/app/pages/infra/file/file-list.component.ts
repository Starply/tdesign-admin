import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TInput,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, FileRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

@Component({
  selector: 'app-infra-file-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TInput,
    BatchDeleteDialogComponent,
  ],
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
export class InfraFileListComponent extends CrudPage<FileRow, Record<string, never>> {
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  protected readonly pageUrl = '/admin-api/infra/file/page';
  protected readonly entityName = '文件';

  readonly uploading = signal(false);
  readonly queryPath = signal('');

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'id', title: '文件编号', width: 210, ellipsis: true },
    { colKey: 'name', title: '文件名', width: 220, ellipsis: true },
    { colKey: 'path', title: '文件路径', width: 240, ellipsis: true },
    { colKey: 'type', title: '文件类型', width: 120 },
    { colKey: 'size', title: '大小', width: 100 },
    { colKey: 'url', title: '访问地址', width: 380 },
    { colKey: 'createTime', title: '上传时间', width: 170 },
    { colKey: 'op', title: '操作', width: 90, fixed: 'right' },
  ];

  override emptyForm(): Record<string, never> {
    return {};
  }

  toForm(): Record<string, never> {
    return {};
  }

  protected override toPayload(): Record<string, unknown> {
    return {};
  }

  protected override queryParams() {
    return {
      path: this.queryPath().trim(),
    };
  }

  protected override resetQuery(): void {
    this.queryPath.set('');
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
      this.message.error(this.errorText(error, '上传文件失败'));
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
}
