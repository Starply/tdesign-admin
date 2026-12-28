import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TRadioGroup,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type {
  RadioValue,
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
} from '@tdesign-ng/components';
import { firstValueFrom } from 'rxjs';

import { CrudPage } from '../../../core/crud-page';
import { HasPermDirective } from '../../../core/has-permission.directive';
import { ApiResult, NotifyTemplateRow, OptionRow } from '../../../core/models';
import { DictLabelPipe } from '../../../shared/dict-label.pipe';
import { DictSelectComponent } from '../../../shared/dict-select.component';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface NotifyTemplateForm {
  name: string;
  code: string;
  nickname: string;
  content: string;
  type: number;
  paramsText: string;
  status: number;
  remark: string;
}

const EMPTY_FORM: NotifyTemplateForm = {
  name: '',
  code: '',
  nickname: '',
  content: '',
  type: 1,
  paramsText: '',
  status: 0,
  remark: '',
};

@Component({
  selector: 'app-notify-template-list',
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
    TRadioGroup,
    TSelect,
    TTextarea,
    HasPermDirective,
    DictLabelPipe,
    DictSelectComponent,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">模板管理</h2>
          <p class="page-subtitle">维护站内信模板，支持按会员 / 管理员测试发送。</p>
        </div>
        <t-button
          *hasPerm="'system:notify-template:create'"
          theme="primary"
          (click)="openCreate()"
        >
          新增模板
        </t-button>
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
          <app-dict-select
            style="width: 150px;"
            placeholder="类型"
            type="system_notify_template_type"
            [clearable]="true"
            [value]="queryTypeText()"
            (valueChange)="onQueryTypeChange($event)"
          />
          <t-select
            style="width: 130px;"
            placeholder="状态"
            clearable
            [options]="statusOptions"
            [value]="queryStatus()"
            (valueChange)="queryStatus.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button
            *hasPerm="'system:notify-template:delete'"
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
            {{ row.type | dictLabel: 'system_notify_template_type' }}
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
            <t-button
              *hasPerm="'system:notify-template:update'"
              variant="text"
              theme="primary"
              (click)="edit(row)"
            >
              编辑
            </t-button>
            <t-button
              *hasPerm="'system:notify-template:update'"
              variant="text"
              theme="primary"
              (click)="openSend(row)"
            >
              测试
            </t-button>
            <t-button
              *hasPerm="'system:notify-template:delete'"
              variant="text"
              theme="danger"
              (click)="askDelete(row)"
            >
              删除
            </t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑站内信模板' : '新增站内信模板'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="760"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="100">
        <t-form-item label="模板编码" name="code">
          <t-input
            name="code"
            placeholder="如 system_notice"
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
        <t-form-item label="发送人名称" name="nickname">
          <t-input
            name="nickname"
            placeholder="站内信展示的发送人"
            [ngModel]="form().nickname"
            (ngModelChange)="patchForm('nickname', $event)"
          />
        </t-form-item>
        <t-form-item label="模板类型" name="type">
          <app-dict-select
            type="system_notify_template_type"
            [value]="form().type + ''"
            (valueChange)="onFormTypeChange($event)"
          />
        </t-form-item>
        <t-form-item label="模板内容" name="content">
          <t-textarea
            name="content"
            placeholder="支持 {key} 占位符"
            [ngModel]="form().content"
            (ngModelChange)="patchForm('content', $event)"
          />
        </t-form-item>
        <t-form-item label="参数" name="params">
          <t-input
            name="params"
            placeholder="多个参数用英文逗号分隔，如 name,time"
            [ngModel]="form().paramsText"
            (ngModelChange)="patchForm('paramsText', $event)"
          />
        </t-form-item>
        <t-form-item label="状态" name="status">
          <t-select
            [options]="statusOptions"
            [value]="form().status"
            (valueChange)="patchForm('status', asNumber($event) ?? 0)"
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
      header="删除站内信模板"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除站内信模板「{{ pendingDelete()?.name }}」吗？
    </t-dialog>

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />

    <t-dialog
      [visible]="sendVisible()"
      header="测试发送"
      [confirmBtn]="'发送'"
      [confirmLoading]="sendSaving()"
      (visibleChange)="sendVisible.set($event)"
      (confirm)="submitSend()"
    >
      <t-form [labelWidth]="110">
        <t-form-item label="模板内容">
          <t-textarea [ngModel]="sendTemplate()?.content ?? ''" [readonly]="true" />
        </t-form-item>
        <t-form-item label="用户类型">
          <t-radio-group
            [options]="userTypeOptions"
            [value]="sendUserType()"
            (valueChange)="onSendUserTypeChange($event)"
          />
        </t-form-item>
        @if (sendUserType() === 1) {
          <t-form-item label="接收人ID">
            <t-input
              type="number"
              placeholder="请输入接收人用户编号"
              [ngModel]="sendUserId()"
              (ngModelChange)="onSendUserIdInput($event)"
            />
          </t-form-item>
        } @else {
          <t-form-item label="接收人">
            <t-select
              placeholder="请选择接收人"
              [options]="userOptions()"
              [value]="sendUserId()"
              (valueChange)="sendUserId.set(asNumber($event))"
            />
          </t-form-item>
        }
        @for (param of sendTemplate()?.params ?? []; track param) {
          <t-form-item [label]="'参数 {' + param + '}'">
            <t-input
              [placeholder]="'请输入 ' + param + ' 参数'"
              [ngModel]="sendParams()[param] ?? ''"
              (ngModelChange)="setSendParam(param, $event)"
            />
          </t-form-item>
        }
      </t-form>
    </t-dialog>
  `,
})
export class NotifyTemplateListComponent extends CrudPage<
  NotifyTemplateRow,
  NotifyTemplateForm
> {
  protected readonly pageUrl = '/admin-api/system/notify-template/page';
  protected readonly entityName = '站内信模板';

  readonly queryCode = signal('');
  readonly queryName = signal('');
  readonly queryType = signal<number | null>(null);
  readonly queryStatus = signal<number | null>(null);

  readonly sendVisible = signal(false);
  readonly sendSaving = signal(false);
  readonly sendTemplate = signal<NotifyTemplateRow | null>(null);
  readonly sendUserType = signal(1);
  readonly sendUserId = signal<number | null>(null);
  readonly sendParams = signal<Record<string, string>>({});
  readonly userOptions = signal<OptionRow[]>([]);
  readonly userTypeOptions = [
    { label: '会员', value: 1 },
    { label: '管理员', value: 2 },
  ];

  readonly statusOptions = [
    { label: '开启', value: 0 },
    { label: '禁用', value: 1 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'code', title: '模板编码', width: 190 },
    { colKey: 'name', title: '模板名称', width: 190 },
    { colKey: 'nickname', title: '发送人名称', width: 150 },
    { colKey: 'type', title: '类型', width: 90 },
    { colKey: 'status', title: '状态', width: 80 },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 180, fixed: 'right' },
  ];

  override emptyForm(): NotifyTemplateForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      code: this.queryCode().trim(),
      name: this.queryName().trim(),
      type: this.queryType(),
      status: this.queryStatus(),
    };
  }

  toForm(template: NotifyTemplateRow): NotifyTemplateForm {
    return {
      name: template.name,
      code: template.code,
      nickname: template.nickname ?? '',
      content: template.content ?? '',
      type: template.type,
      paramsText: (template.params ?? []).join(','),
      status: template.status,
      remark: template.remark ?? '',
    };
  }

  protected override toPayload(form: NotifyTemplateForm): Record<string, unknown> {
    return {
      name: form.name.trim(),
      code: form.code.trim(),
      nickname: form.nickname.trim() || undefined,
      content: form.content,
      type: form.type,
      params: form.paramsText
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      status: form.status,
      remark: form.remark.trim() || undefined,
    };
  }

  protected override validateForm(form: NotifyTemplateForm): string | null {
    return form.code.trim() && form.name.trim() ? null : '模板编码和名称不能为空';
  }

  protected override resetQuery(): void {
    this.queryCode.set('');
    this.queryName.set('');
    this.queryType.set(null);
    this.queryStatus.set(null);
  }

  onQueryTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryType.set(single == null || single === '' ? null : Number(single));
  }

  /** 字典值为字符串，查询条件为数字，这里做展示层转换。 */
  queryTypeText(): string | null {
    const type = this.queryType();
    return type == null ? null : String(type);
  }

  onFormTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('type', single == null || single === '' ? 1 : Number(single));
  }

  async openSend(row: NotifyTemplateRow): Promise<void> {
    this.sendTemplate.set(null);
    this.sendUserType.set(1);
    this.sendUserId.set(null);
    this.sendParams.set({});
    this.sendVisible.set(true);
    try {
      const [detailResult, usersResult] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<NotifyTemplateRow>>('/admin-api/system/notify-template/get', {
            params: { id: row.id },
          }),
        ),
        firstValueFrom(
          this.http.get<ApiResult<Array<{ id: number; nickname: string; username?: string }>>>(
            '/admin-api/system/user/simple-list',
          ),
        ),
      ]);
      if (detailResult.code !== 0 || !detailResult.data) {
        throw new Error(detailResult.msg ?? '获取模板失败');
      }
      this.sendTemplate.set(detailResult.data);
      this.sendParams.set(
        Object.fromEntries((detailResult.data.params ?? []).map((param) => [param, ''])),
      );
      if (usersResult.code === 0) {
        this.userOptions.set(
          (usersResult.data ?? []).map((user) => ({
            label: user.nickname || user.username || String(user.id),
            value: user.id,
          })),
        );
      }
    } catch (error) {
      this.sendVisible.set(false);
      this.message.error(this.errorText(error, '获取模板失败'));
    }
  }

  onSendUserTypeChange(value: RadioValue): void {
    this.sendUserType.set(Number(value) === 2 ? 2 : 1);
    this.sendUserId.set(null);
  }

  onSendUserIdInput(value: string | number): void {
    const text = String(value ?? '').trim();
    this.sendUserId.set(text ? Number(text) : null);
  }

  setSendParam(param: string, value: string): void {
    this.sendParams.update((params) => ({ ...params, [param]: value }));
  }

  async submitSend(): Promise<void> {
    const template = this.sendTemplate();
    if (!template) return;
    const userId = this.sendUserId();
    if (userId == null || Number.isNaN(userId) || userId <= 0) {
      this.message.warning('请输入或选择接收人');
      return;
    }
    const params = this.sendParams();
    const missing = (template.params ?? []).find((param) => !params[param]?.trim());
    if (missing) {
      this.message.warning(`请填写参数 ${missing}`);
      return;
    }
    this.sendSaving.set(true);
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<number>>('/admin-api/system/notify-template/send-notify', {
          userId,
          userType: this.sendUserType(),
          templateCode: template.code,
          templateParams: params,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '发送失败');
      this.message.success(
        result.data ? `提交发送成功！发送结果见发送日志编号：${result.data}` : '提交发送成功',
      );
      this.sendVisible.set(false);
    } catch (error) {
      this.message.error(this.errorText(error, '发送失败'));
    } finally {
      this.sendSaving.set(false);
    }
  }
}
