import { Pipe, PipeTransform, inject } from '@angular/core';

import { DictStore } from '../core/dict.store';

/**
 * 字典标签：`{{ row.type | dictLabel: 'system_notice_type' }}`
 * 使用非纯管道，字典异步加载完成后自动刷新已有行。
 */
@Pipe({ name: 'dictLabel', pure: false })
export class DictLabelPipe implements PipeTransform {
  private readonly dict = inject(DictStore);

  transform(value: string | number | null | undefined, type: string): string {
    return this.dict.label(type, value);
  }
}
