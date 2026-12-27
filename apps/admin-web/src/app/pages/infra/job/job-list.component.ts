import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TInputNumber,
  TSelect,
  TSwitch,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type {
  InputNumberValue,
  SwitchValue,
  TableColumn,
} from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, JobRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface JobForm {
  name: string;
  handlerName: string;
  handlerParam: string;
  cronExpression: string;
  retryCount: number;
  retryInterval: number;
  monitorTimeout: number;
}

const EMPTY_FORM: JobForm = {
  name: '',
  handlerName: '',
  handlerParam: '',
  cronExpression: '',
  retryCount: 0,
  retryInterval: 0,
  monitorTimeout: 0,
};

@Component({
  selector: 'app-infra-job-list',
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
    TInputNumber,
    TSelect,
    TSwitch,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">定时任务</h2>
          <p class="page-subtitle">
            真实后端 /infra/job 接口，维护 Quartz 任务与执行日志。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增任务</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="任务名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="处理器名字"
            [ngModel]="queryHandlerName()"
            (ngModelChange)="queryHandlerName.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 130px;"
            placeholder="任务状态"
            clearable
            [options]="statusOptions"
            [value]="queryStatus()"
            (valueChange)="queryStatus.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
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
            <t-switch
              [value]="row.status"
              [customValue]="[1, 2]"
              (valueChange)="toggleStatus(row, $event)"
            />
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="primary" (click)="openLogs(row)">日志</t-button>
            <t-button variant="text" theme="primary" (click)="askTrigger(row)">执行</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑定时任务' : '新增定时任务'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="110">
        <t-form-item label="任务名称" name="name">
          <t-input
            name="name"
            placeholder="请输入任务名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="处理器名字" name="handlerName">
          <t-input
            name="handlerName"
            placeholder="如 systemUserSyncJob"
            [ngModel]="form().handlerName"
            (ngModelChange)="patchForm('handlerName', $event)"
          />
        </t-form-item>
        <t-form-item label="处理器参数" name="handlerParam">
          <t-input
            name="handlerParam"
            placeholder="可选，传给处理器的字符串参数"
            [ngModel]="form().handlerParam"
            (ngModelChange)="patchForm('handlerParam', $event)"
          />
        </t-form-item>
        <t-form-item label="CRON 表达式" name="cronExpression">
          <div style="width: 100%;">
            <t-input
              name="cronExpression"
              placeholder="如 0 0 2 * * ?"
              [ngModel]="form().cronExpression"
              (ngModelChange)="patchForm('cronExpression', $event)"
            />
            @if (nextTimes().length) {
              <div class="hint">下次执行：{{ nextTimesText() }}</div>
            }
          </div>
        </t-form-item>
        <t-form-item label="重试次数" name="retryCount">
          <t-input-number
            [min]="0"
            [value]="form().retryCount"
            (valueChange)="patchNumber('retryCount', $event)"
          />
        </t-form-item>
        <t-form-item label="重试间隔(ms)" name="retryInterval">
          <t-input-number
            [min]="0"
            [value]="form().retryInterval"
            (valueChange)="patchNumber('retryInterval', $event)"
          />
        </t-form-item>
        <t-form-item label="监控超时(ms)" name="monitorTimeout">
          <t-input-number
            [min]="0"
            [value]="form().monitorTimeout"
            (valueChange)="patchNumber('monitorTimeout', $event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="triggerVisible()"
      header="手动执行任务"
      [confirmBtn]="'执行'"
      (visibleChange)="triggerVisible.set($event)"
      (confirm)="confirmTrigger()"
    >
      确认立即执行一次任务「{{ pendingRow()?.name }}」吗？
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除定时任务"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除定时任务「{{ pendingDelete()?.name }}」吗？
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
      .hint {
        margin-top: 4px;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }
    `,
  ],
})
export class InfraJobListComponent extends CrudPage<JobRow, JobForm> {
  private readonly router = inject(Router);

  protected readonly pageUrl = '/admin-api/infra/job/page';
  protected readonly entityName = '任务';

  readonly queryName = signal('');
  readonly queryHandlerName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly triggerVisible = signal(false);
  readonly pendingRow = signal<JobRow | null>(null);
  readonly nextTimes = signal<number[]>([]);

  readonly statusOptions = [
    { label: '开启', value: 1 },
    { label: '暂停', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'name', title: '任务名称', width: 200, ellipsis: true },
    { colKey: 'handlerName', title: '处理器', width: 220, ellipsis: true },
    { colKey: 'handlerParam', title: '参数', width: 140, ellipsis: true },
    { colKey: 'cronExpression', title: 'CRON 表达式', width: 160 },
    { colKey: 'retryCount', title: '重试次数', width: 90 },
    { colKey: 'retryInterval', title: '重试间隔(ms)', width: 120 },
    { colKey: 'monitorTimeout', title: '监控超时(ms)', width: 120 },
    { colKey: 'status', title: '状态', width: 80 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 240, fixed: 'right' },
  ];

  override emptyForm(): JobForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      handlerName: this.queryHandlerName().trim(),
      status: this.queryStatus(),
    };
  }

  toForm(row: JobRow): JobForm {
    return {
      name: row.name ?? '',
      handlerName: row.handlerName ?? '',
      handlerParam: row.handlerParam ?? '',
      cronExpression: row.cronExpression ?? '',
      retryCount: row.retryCount ?? 0,
      retryInterval: row.retryInterval ?? 0,
      monitorTimeout: row.monitorTimeout ?? 0,
    };
  }

  protected override toPayload(form: JobForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      handlerName: form.handlerName.trim(),
      handlerParam: form.handlerParam.trim(),
      cronExpression: form.cronExpression.trim(),
      retryCount: form.retryCount,
      retryInterval: form.retryInterval,
      monitorTimeout: form.monitorTimeout,
    };
  }

  protected override validateForm(form: JobForm): string | null {
    return form.name.trim() && form.handlerName.trim() && form.cronExpression.trim()
      ? null
      : '任务名称、处理器与 CRON 表达式不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryHandlerName.set('');
    this.queryStatus.set(null);
  }

  async exportData(): Promise<void> {
    await this.exportExcel('/admin-api/infra/job/export-excel', '定时任务.xlsx');
  }

  protected override async fetchDetail(row: JobRow): Promise<JobRow> {
    return row;
  }

  override openCreate(): void {
    this.nextTimes.set([]);
    super.openCreate();
  }

  override async edit(row: JobRow): Promise<void> {
    this.nextTimes.set([]);
    await super.edit(row);
    void this.loadNextTimes(row.id);
  }

  async loadNextTimes(id: number): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<number[]>>('/admin-api/infra/job/get_next_times', {
          params: { id, count: 5 },
        }),
      );
      if (result.code === 0) this.nextTimes.set(result.data ?? []);
    } catch {
      this.nextTimes.set([]);
    }
  }

  nextTimesText(): string {
    return this.nextTimes()
      .map((time) => new Date(time).toLocaleString('zh-CN'))
      .join('，');
  }

  patchNumber(
    key: 'retryCount' | 'retryInterval' | 'monitorTimeout',
    value: InputNumberValue,
  ): void {
    const parsed = Number(value);
    this.patchForm(key, Number.isFinite(parsed) ? parsed : 0);
  }

  async toggleStatus(row: JobRow, value: SwitchValue): Promise<void> {
    const status = Number(value);
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/infra/job/update-status', null, {
          params: { id: row.id, status },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '状态修改失败');
      this.message.success(status === 1 ? '任务已开启' : '任务已暂停');
    } catch (error) {
      this.message.error(this.errorText(error, '修改任务状态失败'));
    } finally {
      await this.load();
    }
  }

  openLogs(row: JobRow): void {
    void this.router.navigate(['/infra/job-log'], {
      queryParams: { jobId: row.id, handlerName: row.handlerName },
    });
  }

  askTrigger(row: JobRow): void {
    this.pendingRow.set(row);
    this.triggerVisible.set(true);
  }

  async confirmTrigger(): Promise<void> {
    const row = this.pendingRow();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/infra/job/trigger', null, {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '执行失败');
      this.message.success('任务已触发执行');
      this.triggerVisible.set(false);
      this.pendingRow.set(null);
    } catch (error) {
      this.message.error(this.errorText(error, '触发任务失败'));
    }
  }
}
