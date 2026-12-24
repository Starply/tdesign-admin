import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { ApiResult, DictDataRow } from './models';

const SIMPLE_LIST_URL = '/admin-api/system/dict-data/list-all-simple';

/**
 * 字典缓存：一次性拉取后端全部字典数据并按 dictType 分桶，
 * 供 *dictLabel 管道与 app-dict-select 复用，避免每个页面重复请求。
 */
@Injectable({ providedIn: 'root' })
export class DictStore {
  private readonly http = inject(HttpClient);
  private readonly buckets = signal<Record<string, DictDataRow[]>>({});
  private loading: Promise<void> | null = null;

  /** 首次访问时加载全部字典；失败不阻塞页面，标签回退为原始值。 */
  async ensureLoaded(): Promise<void> {
    if (Object.keys(this.buckets()).length) return;
    this.loading ??= this.fetch();
    await this.loading;
  }

  byType(type: string): DictDataRow[] {
    return this.buckets()[type] ?? [];
  }

  /** 取字典标签；查不到时回退为原始值。 */
  label(type: string, value: string | number | null | undefined): string {
    if (value == null || value === '') return '';
    const row = this.byType(type).find((item) => String(item.value) === String(value));
    return row?.label ?? String(value);
  }

  private async fetch(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<DictDataRow[]>>(SIMPLE_LIST_URL),
      );
      if (result.code !== 0) return;
      const buckets: Record<string, DictDataRow[]> = {};
      for (const row of result.data ?? []) {
        (buckets[row.dictType] ??= []).push(row);
      }
      this.buckets.set(buckets);
    } catch {
      // 字典接口异常时保留空缓存，下次访问可重试
    } finally {
      this.loading = null;
    }
  }
}
