import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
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
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type {
  InputNumberValue,
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
} from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, FileConfigRow } from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface FileConfigForm {
  name: string;
  storage: number;
  remark: string;
  domain: string;
  basePath: string;
  host: string;
  port: number;
  username: string;
  password: string;
  mode: string;
  shareName: string;
  endpoint: string;
  bucket: string;
  accessKey: string;
  accessSecret: string;
  region: string;
  enablePathStyleAccess: boolean;
  enablePublicAccess: boolean;
}

const STORAGE_OPTIONS = [
  { label: '数据库', value: 1 },
  { label: '本地磁盘', value: 10 },
  { label: 'FTP', value: 11 },
  { label: 'SFTP', value: 12 },
  { label: 'SMB', value: 13 },
  { label: 'S3 兼容存储', value: 20 },
];

const EMPTY_FORM: FileConfigForm = {
  name: '',
  storage: 10,
  remark: '',
  domain: '',
  basePath: '',
  host: '',
  port: 21,
  username: '',
  password: '',
  mode: 'Passive',
  shareName: '',
  endpoint: '',
  bucket: '',
  accessKey: '',
  accessSecret: '',
  region: '',
  enablePathStyleAccess: true,
  enablePublicAccess: false,
};

function textOf(value: unknown): string {
  return value == null ? '' : String(value);
}

@Component({
  selector: 'app-infra-file-config-list',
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
    TInputNumber,
    TSelect,
    TSwitch,
    TTextarea,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">文件配置</h2>
          <p class="page-subtitle">
            真实后端 /infra/file-config 接口，维护数据库 / 本地 / FTP / SFTP / SMB / S3 存储器。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增配置</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="配置名称"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 160px;"
            placeholder="存储器"
            clearable
            [options]="storageOptions"
            [value]="queryStorage()"
            (valueChange)="queryStorage.set(asNumber($event))"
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
          <ng-template tTableCell="storage" let-row>
            {{ storageLabel(row.storage) }}
          </ng-template>
          <ng-template tTableCell="master" let-row>
            <t-tag [theme]="row.master ? 'success' : 'default'" variant="light">
              {{ row.master ? '主配置' : '普通' }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="primary" (click)="test(row)">测试</t-button>
            @if (!row.master) {
              <t-button variant="text" theme="primary" (click)="askMaster(row)">设为主配置</t-button>
            }
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑文件配置' : '新增文件配置'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="720"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form class="form-grid" [labelWidth]="120">
        <t-form-item label="配置名称" name="name">
          <t-input
            name="name"
            placeholder="请输入配置名称"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="存储器" name="storage">
          <t-select
            [options]="storageOptions"
            [value]="form().storage"
            (valueChange)="patchForm('storage', asNumber($event) ?? 10)"
          />
        </t-form-item>

        @if (form().storage !== 1) {
          <t-form-item label="基础路径" name="basePath">
            <t-input
              name="basePath"
              [placeholder]="form().storage === 10 ? '如 /tmp/upload' : '远程目录，如 /upload'"
              [ngModel]="form().basePath"
              (ngModelChange)="patchForm('basePath', $event)"
            />
          </t-form-item>
        }

        @if (form().storage === 11 || form().storage === 12 || form().storage === 13) {
          <t-form-item label="主机地址" name="host">
            <t-input
              name="host"
              placeholder="如 127.0.0.1"
              [ngModel]="form().host"
              (ngModelChange)="patchForm('host', $event)"
            />
          </t-form-item>
          <t-form-item label="端口" name="port">
            <t-input-number
              [min]="1"
              [value]="form().port"
              (valueChange)="patchNumber('port', $event)"
            />
          </t-form-item>
          <t-form-item label="用户名" name="username">
            <t-input
              name="username"
              [ngModel]="form().username"
              (ngModelChange)="patchForm('username', $event)"
            />
          </t-form-item>
          <t-form-item label="密码" name="password">
            <t-input
              name="password"
              type="password"
              [ngModel]="form().password"
              (ngModelChange)="patchForm('password', $event)"
            />
          </t-form-item>
        }

        @if (form().storage === 11) {
          <t-form-item label="连接模式" name="mode">
            <t-select
              [options]="ftpModeOptions"
              [value]="form().mode"
              (valueChange)="onModeChange($event)"
            />
          </t-form-item>
        }

        @if (form().storage === 13) {
          <t-form-item label="共享名" name="shareName">
            <t-input
              name="shareName"
              placeholder="如 share"
              [ngModel]="form().shareName"
              (ngModelChange)="patchForm('shareName', $event)"
            />
          </t-form-item>
        }

        @if (form().storage === 20) {
          <t-form-item label="Endpoint" name="endpoint">
            <t-input
              name="endpoint"
              placeholder="如 http://127.0.0.1:9000"
              [ngModel]="form().endpoint"
              (ngModelChange)="patchForm('endpoint', $event)"
            />
          </t-form-item>
          <t-form-item label="存储桶" name="bucket">
            <t-input
              name="bucket"
              [ngModel]="form().bucket"
              (ngModelChange)="patchForm('bucket', $event)"
            />
          </t-form-item>
          <t-form-item label="Access Key" name="accessKey">
            <t-input
              name="accessKey"
              [ngModel]="form().accessKey"
              (ngModelChange)="patchForm('accessKey', $event)"
            />
          </t-form-item>
          <t-form-item label="Secret Key" name="accessSecret">
            <t-input
              name="accessSecret"
              type="password"
              [ngModel]="form().accessSecret"
              (ngModelChange)="patchForm('accessSecret', $event)"
            />
          </t-form-item>
          <t-form-item label="区域" name="region">
            <t-input
              name="region"
              placeholder="如 us-east-1，可留空"
              [ngModel]="form().region"
              (ngModelChange)="patchForm('region', $event)"
            />
          </t-form-item>
          <t-form-item label="Path Style" name="enablePathStyleAccess">
            <t-switch
              [value]="form().enablePathStyleAccess"
              (valueChange)="patchForm('enablePathStyleAccess', $event === true)"
            />
          </t-form-item>
          <t-form-item label="公共读" name="enablePublicAccess">
            <t-switch
              [value]="form().enablePublicAccess"
              (valueChange)="patchForm('enablePublicAccess', $event === true)"
            />
          </t-form-item>
        }

        <t-form-item label="访问域名" name="domain">
          <t-input
            name="domain"
            placeholder="如 http://127.0.0.1:48080"
            [ngModel]="form().domain"
            (ngModelChange)="patchForm('domain', $event)"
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
      [visible]="masterVisible()"
      header="设为主配置"
      [confirmBtn]="'确定'"
      (visibleChange)="masterVisible.set($event)"
      (confirm)="confirmMaster()"
    >
      确认将「{{ pendingMaster()?.name }}」设为默认文件存储器吗？后续上传都会使用该配置。
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除文件配置"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除文件配置「{{ pendingDelete()?.name }}」吗？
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
})
export class InfraFileConfigListComponent extends CrudPage<FileConfigRow, FileConfigForm> {
  protected readonly pageUrl = '/admin-api/infra/file-config/page';
  protected readonly entityName = '文件配置';

  readonly queryName = signal('');
  readonly queryStorage = signal<number | null>(null);

  readonly masterVisible = signal(false);
  readonly pendingMaster = signal<FileConfigRow | null>(null);

  readonly storageOptions = STORAGE_OPTIONS;
  readonly ftpModeOptions = [
    { label: '被动模式', value: 'Passive' },
    { label: '主动模式', value: 'Active' },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'name', title: '配置名称', width: 240, ellipsis: true },
    { colKey: 'storage', title: '存储器', width: 140 },
    { colKey: 'master', title: '主配置', width: 100 },
    { colKey: 'remark', title: '备注', width: 320, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 260, fixed: 'right' },
  ];

  override emptyForm(): FileConfigForm {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      storage: this.queryStorage(),
    };
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.queryStorage.set(null);
  }

  /** 列表行已携带 config 字段，无需再请求详情接口。 */
  protected override async fetchDetail(row: FileConfigRow): Promise<FileConfigRow> {
    return row;
  }

  toForm(row: FileConfigRow): FileConfigForm {
    const config = (row.config ?? {}) as Record<string, unknown>;
    return {
      ...EMPTY_FORM,
      name: row.name ?? '',
      storage: row.storage ?? 10,
      remark: row.remark ?? '',
      domain: textOf(config['domain']),
      basePath: textOf(config['basePath']),
      host: textOf(config['host']),
      port: Number(config['port'] ?? 21),
      username: textOf(config['username']),
      password: textOf(config['password']),
      mode: textOf(config['mode']) || 'Passive',
      shareName: textOf(config['shareName']),
      endpoint: textOf(config['endpoint']),
      bucket: textOf(config['bucket']),
      accessKey: textOf(config['accessKey']),
      accessSecret: textOf(config['accessSecret']),
      region: textOf(config['region']),
      enablePathStyleAccess: config['enablePathStyleAccess'] !== false,
      enablePublicAccess: config['enablePublicAccess'] === true,
    };
  }

  protected override toPayload(form: FileConfigForm): Record<string, unknown> {
    const config: Record<string, unknown> = { domain: form.domain.trim() };
    if (form.storage !== 1) config['basePath'] = form.basePath.trim();
    if (form.storage === 11 || form.storage === 12 || form.storage === 13) {
      config['host'] = form.host.trim();
      config['port'] = form.port;
      config['username'] = form.username.trim();
      config['password'] = form.password;
    }
    if (form.storage === 11) config['mode'] = form.mode;
    if (form.storage === 13) config['shareName'] = form.shareName.trim();
    if (form.storage === 20) {
      config['endpoint'] = form.endpoint.trim();
      config['bucket'] = form.bucket.trim();
      config['accessKey'] = form.accessKey.trim();
      config['accessSecret'] = form.accessSecret;
      if (form.region.trim()) config['region'] = form.region.trim();
      config['enablePathStyleAccess'] = form.enablePathStyleAccess;
      config['enablePublicAccess'] = form.enablePublicAccess;
    }

    return {
      name: form.name.trim(),
      storage: form.storage,
      remark: form.remark.trim(),
      config,
    };
  }

  protected override validateForm(form: FileConfigForm): string | null {
    if (!form.name.trim()) return '配置名称不能为空';
    if (!form.domain.trim()) return '访问域名不能为空';
    if (form.storage !== 1 && !form.basePath.trim()) return '基础路径不能为空';
    return null;
  }

  storageLabel(storage: number): string {
    return STORAGE_OPTIONS.find((item) => item.value === storage)?.label ?? String(storage ?? '-');
  }

  onModeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('mode', single == null ? 'Passive' : String(single));
  }

  patchNumber(key: 'port', value: InputNumberValue): void {
    const parsed = Number(value);
    this.patchForm(key, Number.isFinite(parsed) ? parsed : 0);
  }

  async test(row: FileConfigRow): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<string>>('/admin-api/infra/file-config/test', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '测试失败');
      this.message.success(`测试通过：${result.data}`);
    } catch (error) {
      this.message.error(this.errorText(error, '测试文件配置失败'));
    }
  }

  askMaster(row: FileConfigRow): void {
    this.pendingMaster.set(row);
    this.masterVisible.set(true);
  }

  async confirmMaster(): Promise<void> {
    const row = this.pendingMaster();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.put<ApiResult<boolean>>('/admin-api/infra/file-config/update-master', null, {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '设置失败');
      this.message.success('已设为默认文件存储器');
      this.masterVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '设置主配置失败'));
    }
  }
}
