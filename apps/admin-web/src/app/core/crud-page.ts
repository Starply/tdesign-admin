import { HttpClient, HttpResponse } from '@angular/common/http';
import { Directive, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TMessageService } from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TablePageChangeEvent,
  TableSelectChangeEvent,
} from '@tdesign-ng/components';

import { I18nService } from './i18n.service';
import { ApiResult, PageResult } from './models';

/** 查询参数值；null / undefined 会被基类过滤掉，不发送给后端。 */
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

interface TablePagination {
  current: number;
  pageSize: number;
  total: number;
  showJumper: boolean;
}

/**
 * 通用 CRUD 页面基类：统一分页查询、加载状态、弹窗表单、删除确认与提示文案。
 *
 * 使用约定：
 * - 子类声明 pageUrl / entityName、查询信号与表格列，并实现 emptyForm、queryParams、toForm、toPayload；
 * - 需要额外初始化（如下拉选项）时覆写 initExtra；
 * - 后端缺少 /get 详情接口时覆写 fetchDetail，直接返回列表行；
 * - 增删改查地址默认由分页地址派生，如 /system/user/page → /system/user/{get,create,update,delete}。
 */
@Directive()
export abstract class CrudPage<
  T extends { id: number | string },
  F extends object,
> implements OnInit {
  protected readonly http = inject(HttpClient);
  protected readonly message = inject(TMessageService);
  protected readonly i18n = inject(I18nService);

  /** 分页接口，如 /admin-api/system/user/page。 */
  protected abstract readonly pageUrl: string;
  /** 实体名称，用于提示文案，如「用户」。 */
  protected abstract readonly entityName: string;
  /** 只读页面标记：为 true 时忽略写操作，由 ReadOnlyPage 统一开启。 */
  protected readonly readOnly: boolean = false;

  /** t-table 固定高度，填充内容区剩余空间（跟随布局壳层高度变量）。 */
  readonly tableHeight =
    'calc(100vh - var(--top-tool-height) - var(--tags-view-height) - var(--app-footer-height) - var(--app-content-padding) - var(--app-content-padding) - 226px)';

  readonly rows = signal<T[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);
  readonly pagination = signal<TablePagination>({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly dialogVisible = signal(false);
  readonly saving = signal(false);
  readonly editingId = signal<T['id'] | null>(null);
  readonly deleteVisible = signal(false);
  readonly pendingDelete = signal<T | null>(null);
  readonly form = signal<F>({} as F);

  /** 表格行选择（批量操作）。 */
  readonly selectedRowKeys = signal<Array<string | number>>([]);
  readonly selectedRows = computed(() => {
    const keys = new Set(this.selectedRowKeys());
    return this.rows().filter((row) => keys.has(row.id));
  });
  readonly batchDeleteVisible = signal(false);
  readonly batchDeleting = signal(false);
  readonly exporting = signal(false);

  /** 模板中可直接使用的 t-select 单值 / 多值转换函数。 */
  readonly asNumber = selectNumber;
  readonly asNumbers = selectNumbers;

  constructor() {
    this.form.set(this.emptyForm());
  }

  ngOnInit(): void {
    void this.load();
    this.initExtra();
  }

  /** 表单初值，新增时使用；实现需返回新对象，避免共享引用。 */
  abstract emptyForm(): F;

  /** 列表查询条件。 */
  protected abstract queryParams(): QueryParams;

  /** 列表行 → 表单模型。 */
  abstract toForm(row: T): F;

  /** 表单模型 → 提交体；更新时基类会自动补上 id。 */
  protected abstract toPayload(form: F): Record<string, unknown>;

  /** 额外的初始化逻辑，如下拉选项加载。 */
  protected initExtra(): void {}

  /** 表单校验，返回提示文案表示校验不通过。 */
  protected validateForm(_form: F): string | null {
    return null;
  }

  /** 重置查询信号；由子类覆写。 */
  protected resetQuery(): void {}

  /** 详情接口，默认由分页接口派生。 */
  protected get detailUrl(): string {
    return `${this.endpoint}/get`;
  }

  protected get createUrl(): string {
    return `${this.endpoint}/create`;
  }

  protected get updateUrl(): string {
    return `${this.endpoint}/update`;
  }

  protected get deleteUrl(): string {
    return `${this.endpoint}/delete`;
  }

  /** 批量删除接口，默认由分页地址派生为 .../delete-list。 */
  protected get deleteBatchUrl(): string {
    return `${this.endpoint}/delete-list`;
  }

  private get endpoint(): string {
    return this.pageUrl.replace(/\/page$/, '');
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.selectedRowKeys.set([]);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<T>>>(this.pageUrl, {
          params: this.buildParams(),
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data?.list ?? []);
      this.total.set(result.data?.total ?? 0);
      this.pagination.set({
        current: this.pageNo(),
        pageSize: this.pageSize(),
        total: this.total(),
        showJumper: true,
      });
    } catch (error) {
      this.message.error(this.errorText(error, `加载${this.entityName}失败`));
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.resetQuery();
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  /** 表格勾选变化：同步选中行 key，供批量操作使用。 */
  onSelectChange(event: TableSelectChangeEvent): void {
    this.selectedRowKeys.set(event.selectedRowKeys);
  }

  openCreate(): void {
    if (this.readOnly) return;
    this.editingId.set(null);
    this.form.set(this.emptyForm());
    this.dialogVisible.set(true);
  }

  async edit(row: T): Promise<void> {
    if (this.readOnly) return;
    try {
      const detail = await this.fetchDetail(row);
      this.editingId.set(detail.id);
      this.form.set(this.toForm(detail));
      this.dialogVisible.set(true);
    } catch (error) {
      this.message.error(this.errorText(error, `获取${this.entityName}失败`));
    }
  }

  /** 拉取编辑详情；后端没有 /get 接口时子类可直接返回 row。 */
  protected async fetchDetail(row: T): Promise<T> {
    const result = await firstValueFrom(
      this.http.get<ApiResult<T>>(this.detailUrl, { params: { id: row.id } }),
    );
    if (result.code !== 0 || !result.data) {
      throw new Error(result.msg ?? `获取${this.entityName}失败`);
    }
    return result.data;
  }

  async save(): Promise<void> {
    if (this.readOnly) return;
    const form = this.form();
    const warning = this.validateForm(form);
    if (warning) {
      this.message.warning(warning);
      return;
    }

    const id = this.editingId();
    this.saving.set(true);
    try {
      const body: Record<string, unknown> = this.toPayload(form);
      if (id != null) body['id'] = id;
      const result = await firstValueFrom(
        this.http.request<ApiResult<unknown>>(id == null ? 'POST' : 'PUT', id == null ? this.createUrl : this.updateUrl, {
          body,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? this.i18n.t('crud.saveFailed'));
      this.message.success(
        this.i18n.t(id == null ? 'crud.created' : 'crud.updated', {
          entity: this.entityName,
        }),
      );
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, this.i18n.t('crud.saveFailed')));
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: T): void {
    if (this.readOnly) return;
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    if (this.readOnly) return;
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<unknown>>(this.deleteUrl, { params: { id: row.id } }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? this.i18n.t('crud.deleteFailed'));
      this.message.success(this.i18n.t('crud.deleted', { entity: this.entityName }));
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      // 删除当前页最后一条时回退一页，避免停留在空页。
      if (this.rows().length === 1 && this.pageNo() > 1) {
        this.pageNo.update((value) => value - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, this.i18n.t('crud.deleteFailed')));
    }
  }

  askBatchDelete(): void {
    if (this.readOnly) return;
    if (!this.selectedRowKeys().length) {
      this.message.warning(this.i18n.t('crud.selectFirst', { entity: this.entityName }));
      return;
    }
    this.batchDeleteVisible.set(true);
  }

  async confirmBatchDelete(): Promise<void> {
    if (this.readOnly) return;
    const ids = this.selectedRowKeys();
    if (!ids.length) return;
    this.batchDeleting.set(true);
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<unknown>>(this.deleteBatchUrl, {
          params: { ids: ids.join(',') },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? this.i18n.t('crud.deleteFailed'));
      this.message.success(
        this.i18n.t('crud.batchDeleted', {
          count: ids.length,
          entity: this.entityName,
        }),
      );
      this.batchDeleteVisible.set(false);
      this.selectedRowKeys.set([]);
      // 整页被删空时回退一页，避免停留在空页。
      if (this.rows().length === ids.length && this.pageNo() > 1) {
        this.pageNo.update((value) => value - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, this.i18n.t('crud.batchDeleteFailed')));
    } finally {
      this.batchDeleting.set(false);
    }
  }

  /** 按当前查询条件导出 Excel，文件名优先取响应头 Content-Disposition。 */
  protected async exportExcel(url: string, fallbackName: string): Promise<void> {
    await this.downloadFile(url, fallbackName, this.filterParams());
  }

  /** 下载二进制文件（导出 / 导入模板），自动带上登录凭证与租户头。 */
  protected async downloadFile(
    url: string,
    fallbackName: string,
    params?: Record<string, string | number | boolean>,
  ): Promise<void> {
    if (this.exporting()) return;
    this.exporting.set(true);
    try {
      const response = await firstValueFrom(
        this.http.get(url, {
          params: params ?? {},
          observe: 'response',
          responseType: 'blob',
        }),
      );
      const blob = response.body;
      if (!blob || blob.size === 0) throw new Error('下载失败');
      const contentType = response.headers.get('Content-Type') ?? '';
      if (contentType.includes('application/json')) {
        const text = await blob.text();
        const result = JSON.parse(text) as ApiResult<unknown>;
        throw new Error(result.msg ?? '下载失败');
      }
      const downloadName =
        parseDownloadName(response.headers.get('Content-Disposition')) ?? fallbackName;
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = downloadName;
      link.click();
      URL.revokeObjectURL(href);
    } catch (error) {
      this.message.error(this.errorText(error, '下载失败'));
    } finally {
      this.exporting.set(false);
    }
  }

  patchForm<K extends keyof F>(key: K, value: F[K]): void {
    this.form.update((form) => ({ ...form, [key]: value }));
  }

  /** 统一从异常中提取后端提示，拿不到时回落到兜底文案。 */
  protected errorText(error: unknown, fallback: string): string {
    return error instanceof Error && error.message ? error.message : fallback;
  }

  private filterParams(): Record<string, string | number | boolean> {
    const params: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(this.queryParams())) {
      if (value !== null && value !== undefined) params[key] = value;
    }
    return params;
  }

  private buildParams(): Record<string, string | number | boolean> {
    return {
      pageNo: this.pageNo(),
      pageSize: this.pageSize(),
      ...this.filterParams(),
    };
  }
}

/** 从 Content-Disposition 提取文件名，兼容 filename* 与 URL 编码。 */
function parseDownloadName(header: string | null): string | null {
  if (!header) return null;
  const matched =
    /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header) ??
    /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  const raw = matched?.[1]?.trim();
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** t-select 单值归一化：多选数组取首项，空串视为未选择。 */
export function selectValue(
  value: SelectSingleValue | SelectMultipleValue,
): string | number | null {
  const single = Array.isArray(value) ? value[0] : value;
  if (single == null || single === '') return null;
  if (typeof single === 'string' || typeof single === 'number') return single;
  if (typeof single === 'boolean' || typeof single === 'bigint') return Number(single);
  return null;
}

/** t-select 单值转数字，空值返回 null。 */
export function selectNumber(
  value: SelectSingleValue | SelectMultipleValue,
): number | null {
  const single = selectValue(value);
  return single == null ? null : Number(single);
}

/** t-select 多值转数字数组。 */
export function selectNumbers(
  value: SelectSingleValue | SelectMultipleValue,
): number[] {
  return Array.isArray(value) ? value.map(Number) : [];
}

/**
 * 只读列表页基类：用于日志、流水、令牌等只读页面。
 * 复用分页查询、加载状态、查询/重置与表格高度，不提供表单与删除能力。
 */
@Directive()
export abstract class ReadOnlyPage<T extends { id: number | string }> extends CrudPage<
  T,
  Record<string, never>
> {
  protected override readonly readOnly = true;

  emptyForm(): Record<string, never> {
    return {};
  }

  toForm(): Record<string, never> {
    return {};
  }

  protected override toPayload(): Record<string, unknown> {
    return {};
  }

  protected queryParams(): QueryParams {
    return {};
  }
}
