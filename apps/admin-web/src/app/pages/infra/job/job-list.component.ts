import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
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
  TMessageService,
  TSelect,
  TSwitch,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type {
  InputNumberValue,
  SelectMultipleValue,
  SelectSingleValue,
  SwitchValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, JobRow, PageResult } from '../../../core/models';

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
            (valueChange)="onQueryStatusChange($event)"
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
      确认删除定时任务「{{ pendingRow()?.name }}」吗？
    </t-dialog>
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
export class InfraJobListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly message = inject(TMessageService);

  readonly rows = signal<JobRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryHandlerName = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly triggerVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingRow = signal<JobRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<JobForm>({ ...EMPTY_FORM });
  readonly nextTimes = signal<number[]>([]);

  readonly statusOptions = [
    { label: '开启', value: 1 },
    { label: '暂停', value: 2 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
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

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<JobRow>>>('/admin-api/infra/job/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            name: this.queryName().trim(),
            handlerName: this.queryHandlerName().trim(),
            ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载定时任务失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryName.set('');
    this.queryHandlerName.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  patchForm<K extends keyof JobForm>(key: K, value: JobForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  patchNumber(key: 'retryCount' | 'retryInterval' | 'monitorTimeout', value: InputNumberValue): void {
    const parsed = Number(value);
    this.patchForm(key, Number.isFinite(parsed) ? parsed : 0);
  }

  nextTimesText(): string {
    return this.nextTimes()
      .map((time) => new Date(time).toLocaleString('zh-CN'))
      .join('，');
  }

  openCreate(): void {
    this.editingId.set(null);
    this.nextTimes.set([]);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  edit(row: JobRow): void {
    this.editingId.set(row.id);
    this.form.set({
      name: row.name ?? '',
      handlerName: row.handlerName ?? '',
      handlerParam: row.handlerParam ?? '',
      cronExpression: row.cronExpression ?? '',
      retryCount: row.retryCount ?? 0,
      retryInterval: row.retryInterval ?? 0,
      monitorTimeout: row.monitorTimeout ?? 0,
    });
    this.nextTimes.set([]);
    this.dialogVisible.set(true);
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

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim() || !form.handlerName.trim() || !form.cronExpression.trim()) {
      this.message.warning('任务名称、处理器与 CRON 表达式不能为空');
      return;
    }
    this.saving.set(true);
    try {
      const payload = {
        name: form.name.trim(),
        handlerName: form.handlerName.trim(),
        handlerParam: form.handlerParam.trim(),
        cronExpression: form.cronExpression.trim(),
        retryCount: form.retryCount,
        retryInterval: form.retryInterval,
        monitorTimeout: form.monitorTimeout,
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>('/admin-api/infra/job/update', payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>('/admin-api/infra/job/create', payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '任务已更新' : '任务已创建');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存定时任务失败');
    } finally {
      this.saving.set(false);
    }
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
      this.message.error(error instanceof Error ? error.message : '修改任务状态失败');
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
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '触发任务失败');
    }
  }

  askDelete(row: JobRow): void {
    this.pendingRow.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingRow();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/job/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('任务已删除');
      this.deleteVisible.set(false);
      this.pendingRow.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除定时任务失败');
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
