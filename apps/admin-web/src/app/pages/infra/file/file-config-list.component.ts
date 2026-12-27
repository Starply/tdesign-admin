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
  TInputNumber,
  TMessageService,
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
  SwitchValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, FileConfigRow, PageResult } from '../../../core/models';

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
            (valueChange)="onQueryStorageChange($event)"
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
            (valueChange)="onFormStorageChange($event)"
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
              (valueChange)="onPathStyleChange($event)"
            />
          </t-form-item>
          <t-form-item label="公共读" name="enablePublicAccess">
            <t-switch
              [value]="form().enablePublicAccess"
              (valueChange)="onPublicAccessChange($event)"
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
      确认将「{{ pendingRow()?.name }}」设为默认文件存储器吗？后续上传都会使用该配置。
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除文件配置"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除文件配置「{{ pendingRow()?.name }}」吗？
    </t-dialog>
  `,
})
export class InfraFileConfigListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<FileConfigRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly queryStorage = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly masterVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingRow = signal<FileConfigRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<FileConfigForm>({ ...EMPTY_FORM });

  readonly storageOptions = STORAGE_OPTIONS;
  readonly ftpModeOptions = [
    { label: '被动模式', value: 'Passive' },
    { label: '主动模式', value: 'Active' },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '配置名称', width: 240, ellipsis: true },
    { colKey: 'storage', title: '存储器', width: 140 },
    { colKey: 'master', title: '主配置', width: 100 },
    { colKey: 'remark', title: '备注', width: 320, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 260, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<FileConfigRow>>>('/admin-api/infra/file-config/page', {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            name: this.queryName().trim(),
            ...(this.queryStorage() == null ? {} : { storage: this.queryStorage()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载文件配置失败');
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
    this.queryStorage.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  storageLabel(storage: number): string {
    return STORAGE_OPTIONS.find((item) => item.value === storage)?.label ?? String(storage ?? '-');
  }

  onQueryStorageChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.queryStorage.set(single == null || single === '' ? null : Number(single));
  }

  onFormStorageChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('storage', single == null || single === '' ? 10 : Number(single));
  }

  onModeChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('mode', single == null ? 'Passive' : String(single));
  }

  onPathStyleChange(value: SwitchValue): void {
    this.patchForm('enablePathStyleAccess', value === true);
  }

  onPublicAccessChange(value: SwitchValue): void {
    this.patchForm('enablePublicAccess', value === true);
  }

  patchForm<K extends keyof FileConfigForm>(key: K, value: FileConfigForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  patchNumber(key: 'port', value: InputNumberValue): void {
    const parsed = Number(value);
    this.patchForm(key, Number.isFinite(parsed) ? parsed : 0);
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.dialogVisible.set(true);
  }

  edit(row: FileConfigRow): void {
    const config = (row.config ?? {}) as Record<string, unknown>;
    this.editingId.set(row.id);
    this.form.set({
      ...EMPTY_FORM,
      name: row.name ?? '',
      storage: row.storage ?? 10,
      remark: row.remark ?? '',
      domain: this.text(config['domain']),
      basePath: this.text(config['basePath']),
      host: this.text(config['host']),
      port: Number(config['port'] ?? 21),
      username: this.text(config['username']),
      password: this.text(config['password']),
      mode: this.text(config['mode']) || 'Passive',
      shareName: this.text(config['shareName']),
      endpoint: this.text(config['endpoint']),
      bucket: this.text(config['bucket']),
      accessKey: this.text(config['accessKey']),
      accessSecret: this.text(config['accessSecret']),
      region: this.text(config['region']),
      enablePathStyleAccess: config['enablePathStyleAccess'] !== false,
      enablePublicAccess: config['enablePublicAccess'] === true,
    });
    this.dialogVisible.set(true);
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('配置名称不能为空');
      return;
    }
    if (!form.domain.trim()) {
      this.message.warning('访问域名不能为空');
      return;
    }
    if (form.storage !== 1 && !form.basePath.trim()) {
      this.message.warning('基础路径不能为空');
      return;
    }
    this.saving.set(true);
    try {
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

      const payload = {
        name: form.name.trim(),
        storage: form.storage,
        remark: form.remark.trim(),
        config,
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>('/admin-api/infra/file-config/update', payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>('/admin-api/infra/file-config/create', payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '文件配置已更新' : '文件配置已创建');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存文件配置失败');
    } finally {
      this.saving.set(false);
    }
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
      this.message.error(error instanceof Error ? error.message : '测试文件配置失败');
    }
  }

  askMaster(row: FileConfigRow): void {
    this.pendingRow.set(row);
    this.masterVisible.set(true);
  }

  async confirmMaster(): Promise<void> {
    const row = this.pendingRow();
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
      this.message.error(error instanceof Error ? error.message : '设置主配置失败');
    }
  }

  askDelete(row: FileConfigRow): void {
    this.pendingRow.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingRow();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/infra/file-config/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('文件配置已删除');
      this.deleteVisible.set(false);
      this.pendingRow.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除文件配置失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  private text(value: unknown): string {
    return value == null ? '' : String(value);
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
