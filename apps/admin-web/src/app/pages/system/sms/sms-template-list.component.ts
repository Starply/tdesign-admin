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

import { ApiResult, PageResult, SmsTemplateRow } from '../../../core/models';

interface ChannelOption {
  id: number;
  signature: string;
  code: string;
}

interface SmsTemplateForm {
  channelId: number | null;
  code: string;
  name: string;
  type: number;
  content: string;
  paramsText: string;
  apiTemplateId: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: SmsTemplateForm = {
  channelId: null,
  code: '',
  name: '',
  type: 1,
  content: '',
  paramsText: '',
  apiTemplateId: '',
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-sms-template-list',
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
          <h2 class="page-title">短信模板</h2>
          <p class="page-subtitle">
            真实后端 /system/sms-template 接口，维护验证码、通知、营销类短信模板。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增模板</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="模板编码"
            [ngModel]="queryCode()"
            (ngModelChange)="queryCode.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="模板名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 130px;"
            placeholder="类型"
            clearable
            [options]="typeOptions"
            [value]="queryType()"
            (valueChange)="onQueryTypeChange($event)"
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
          <ng-template tTableCell="type" let-row>
            {{ typeLabel(row.type) }}
          </ng-template>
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
      [header]="editingId() ? '编辑短信模板' : '新增短信模板'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="680"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="110">
        <t-form-item label="短信渠道" name="channelId">
          <t-select
            placeholder="请选择短信渠道"
            [options]="channelOptions()"
            [value]="form().channelId"
            (valueChange)="onChannelChange($event)"
          />
        </t-form-item>
        <t-form-item label="模板编码" name="code">
          <t-input
            name="code"
            placeholder="如 user-sms-register"
            [ngModel]="form().code"
            (ngModelChange)="patchForm('code', $event)"
          />
        </t-form-item>
        <t-form-item label="模板名称" name="name">
          <t-input
            name="name"
            placeholder="请输入模板名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="模板类型" name="type">
          <t-select
            [options]="typeOptions"
            [value]="form().type"
            (valueChange)="onFormTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="模板内容" name="content">
          <t-textarea
            name="content"
            placeholder="如：您的验证码是{code}"
            [ngModel]="form().content"
            (ngModelChange)="patchForm('content', $event)"
          />
        </t-form-item>
        <t-form-item label="参数" name="params">
          <t-input
            name="params"
            placeholder="多个参数用英文逗号分隔，如 code,time"
            [ngModel]="form().paramsText"
            (ngModelChange)="patchForm('paramsText', $event)"
          />
        </t-form-item>
        <t-form-item label="API 模板编号" name="apiTemplateId">
          <t-input
            name="apiTemplateId"
            placeholder="短信服务商侧的模板编号"
            [ngModel]="form().apiTemplateId"
            (ngModelChange)="patchForm('apiTemplateId', $event)"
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
      header="删除短信模板"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除短信模板「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
})
export class SmsTemplateListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<SmsTemplateRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryCode = signal('');
  readonly queryName = signal('');
  readonly queryType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly channelOptions = signal<{ label: string; value: number }[]>([]);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<SmsTemplateRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<SmsTemplateForm>({ ...EMPTY_FORM });

  readonly typeOptions = [
    { label: '验证码', value: 1 },
    { label: '通知', value: 2 },
    { label: '营销', value: 3 },
  ];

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
    { colKey: 'code', title: '模板编码', width: 200 },
    { colKey: 'name', title: '模板名称', width: 200 },
    { colKey: 'type', title: '类型', width: 100 },
    { colKey: 'channelCode', title: '渠道编码', width: 160 },
    { colKey: 'apiTemplateId', title: 'API 模板编号', width: 140 },
    { colKey: 'status', title: '状态', width: 90 },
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
        this.http.get<ApiResult<PageResult<SmsTemplateRow>>>(
          '/admin-api/system/sms-template/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              code: this.queryCode().trim(),
              name: this.queryName().trim(),
              ...(this.queryType() == null ? {} : { type: this.queryType()! }),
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
      this.message.error(error instanceof Error ? error.message : '加载短信模板失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryCode.set('');
    this.queryName.set('');
    this.queryType.set(null);
    this.queryStatus.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  typeLabel(type: number): string {
    return this.typeOptions.find((item) => item.value === type)?.label ?? String(type ?? '-');
  }

  onQueryTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryType.set(single == null || single === '' ? null : Number(single));
  }

  onQueryStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStatus.set(single == null || single === '' ? null : Number(single));
  }

  onFormTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('type', Number(single));
  }

  onFormStatusChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('status', Number(single));
  }

  onChannelChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('channelId', single == null || single === '' ? null : Number(single));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  async openCreate(): Promise<void> {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    await this.ensureChannels();
    this.dialogVisible.set(true);
  }

  async edit(row: SmsTemplateRow): Promise<void> {
    try {
      const [result] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<SmsTemplateRow>>('/admin-api/system/sms-template/get', {
            params: { id: row.id },
          }),
        ),
        this.ensureChannels(),
      ]);
      if (result.code !== 0 || !result.data) throw new Error(result.msg ?? '获取模板失败');
      const template = result.data;
      this.editingId.set(template.id);
      this.form.set({
        channelId: template.channelId,
        code: template.code,
        name: template.name,
        type: template.type,
        content: template.content,
        paramsText: (template.params ?? []).join(','),
        apiTemplateId: template.apiTemplateId ?? '',
        status: template.status,
        remark: template.remark ?? '',
      });
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '获取模板失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.channelId) {
      this.message.warning('请选择短信渠道');
      return;
    }
    if (!form.code.trim() || !form.name.trim() || !form.content.trim()) {
      this.message.warning('模板编码、名称、内容不能为空');
      return;
    }

    this.saving.set(true);
    try {
      const params = form.paramsText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      const body = {
        id: this.editingId() ?? undefined,
        channelId: form.channelId,
        code: form.code.trim(),
        name: form.name.trim(),
        type: form.type,
        content: form.content.trim(),
        params,
        apiTemplateId: form.apiTemplateId.trim() || undefined,
        status: form.status,
        remark: form.remark.trim() || undefined,
      };
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(
          this.editingId() ? 'PUT' : 'POST',
          this.editingId()
            ? '/admin-api/system/sms-template/update'
            : '/admin-api/system/sms-template/create',
          { body },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '已更新模板' : '已新增模板');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: SmsTemplateRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/sms-template/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('已删除模板');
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

  patchForm<K extends keyof SmsTemplateForm>(key: K, value: SmsTemplateForm[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  private async ensureChannels(): Promise<void> {
    if (this.channelOptions().length) return;
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<ChannelOption[]>>(
          '/admin-api/system/sms-channel/simple-list',
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载渠道失败');
      this.channelOptions.set(
        (result.data ?? []).map((item) => ({
          label: `${item.signature}（${item.code}）`,
          value: item.id,
        })),
      );
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载渠道失败');
    }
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
