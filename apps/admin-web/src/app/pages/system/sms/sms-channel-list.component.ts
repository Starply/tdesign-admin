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
  TForm,
  TFormItem,
  TInput,
  TMessageService,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, PageResult, SmsChannelRow } from '../../../core/models';

interface SmsChannelForm {
  signature: string;
  code: string;
  status: number;
  apiKey: string;
  apiSecret: string;
  remark: string;
}

const EMPTY_FORM: SmsChannelForm = {
  signature: '',
  code: '',
  status: 0,
  apiKey: '',
  apiSecret: '',
  remark: '',
};

@Component({
  selector: 'app-sms-channel-list',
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
    TTextarea,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">短信渠道</h2>
          <p class="page-subtitle">
            真实后端 /system/sms-channel 接口，维护短信服务商的签名与密钥。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增渠道</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="短信签名"
            [ngModel]="querySignature()"
            (ngModelChange)="querySignature.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 180px;"
            placeholder="渠道编码"
            [ngModel]="queryCode()"
            (ngModelChange)="queryCode.set($event)"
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
          <ng-template tTableCell="status" let-row>
            <t-tag [theme]="row.status === 0 ? 'success' : 'default'" variant="light">
              {{ row.status === 0 ? '开启' : '禁用' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑短信渠道' : '新增短信渠道'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="640"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="110">
        <t-form-item label="短信签名" name="signature">
          <t-input
            name="signature"
            placeholder="请输入短信签名"
            [ngModel]="form().signature"
            (ngModelChange)="patchForm('signature', $event)"
          />
        </t-form-item>
        <t-form-item label="渠道编码" name="code">
          <t-input
            name="code"
            placeholder="如 TENCENT / ALIYUN / DEBUG"
            [ngModel]="form().code"
            (ngModelChange)="patchForm('code', $event)"
          />
        </t-form-item>
        <t-form-item label="API Key" name="apiKey">
          <t-input
            name="apiKey"
            placeholder="短信服务商账号"
            [ngModel]="form().apiKey"
            (ngModelChange)="patchForm('apiKey', $event)"
          />
        </t-form-item>
        <t-form-item label="API Secret" name="apiSecret">
          <t-input
            name="apiSecret"
            placeholder="短信服务商密钥"
            [ngModel]="form().apiSecret"
            (ngModelChange)="patchForm('apiSecret', $event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="onFormStatusChange($event)"
          />
        </t-form-item>
        <t-form-item label="备注" name="remark">
          <t-textarea
            name="remark"
            placeholder="请输入备注"
            [ngModel]="form().remark"
            (ngModelChange)="patchForm('remark', $event)"
          />
        </t-form-item>
      </t-form>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除短信渠道"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除短信渠道「{{ pendingDelete()?.signature }}」吗？渠道下的短信模板需先清理。
    </t-dialog>
  `,
})
export class SmsChannelListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<SmsChannelRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly querySignature = signal('');
  readonly queryCode = signal('');
  readonly queryStatus = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<SmsChannelRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<SmsChannelForm>({ ...EMPTY_FORM });

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'signature', title: '短信签名', width: 160 },
    { colKey: 'code', title: '渠道编码', width: 160 },
    { colKey: 'status', title: '状态', width: 90 },
    { colKey: 'remark', title: '备注', width: 240, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 140, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<SmsChannelRow>>>(
          '/admin-api/system/sms-channel/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              signature: this.querySignature().trim(),
              code: this.queryCode().trim(),
              ...(this.queryStatus() == null ? {} : { status: this.queryStatus()! }),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载短信渠道失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.querySignature.set('');
    this.queryCode.set('');
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  async edit(row: SmsChannelRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<SmsChannelRow>>('/admin-api/system/sms-channel/get', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取渠道失败');
      const channel = result.data;
      this.editingId.set(channel.id);
      this.form.set({
        signature: channel.signature,
        code: channel.code,
        status: channel.status,
        apiKey: channel.apiKey ?? '',
        apiSecret: channel.apiSecret ?? '',
        remark: channel.remark ?? '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取渠道失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.signature.trim() || !form.code.trim()) {
      this.message.warning('短信签名和渠道编码不能为空');
      return;
    }
    if (!form.apiKey.trim() || !form.apiSecret.trim()) {
      this.message.warning('API Key 与 API Secret 不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const body = {
        id: this.editingId() ?? undefined,
        signature: form.signature.trim(),
        code: form.code.trim(),
        status: form.status,
        apiKey: form.apiKey.trim(),
        apiSecret: form.apiSecret.trim(),
        remark: form.remark.trim() || undefined,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/sms-channel/update'
            : '/admin-api/system/sms-channel/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新渠道' : '已新增渠道');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: SmsChannelRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/sms-channel/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除渠道');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.rows().length === 1 && this.pageNo() > 1) {
        this.pageNo.update((n) => n - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  patchForm<K extends keyof SmsChannelForm>(key: K, value: SmsChannelForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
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
