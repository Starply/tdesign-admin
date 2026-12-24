import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { TSelect } from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
} from '@tdesign-ng/components';

import { DictStore } from '../core/dict.store';

/** 字典下拉：按 dictType 自动加载选项，值统一为字典的字符串 value。 */
@Component({
  selector: 'app-dict-select',
  imports: [TSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <t-select
      [options]="options()"
      [value]="value()"
      [placeholder]="placeholder()"
      [clearable]="clearable()"
      [multiple]="multiple()"
      (valueChange)="valueChange.emit($event)"
    />
  `,
  styles: [
    `
      :host {
        display: inline-block;
        width: 100%;
      }
    `,
  ],
})
export class DictSelectComponent implements OnInit {
  readonly type = input.required<string>();
  readonly value = input<SelectSingleValue | SelectMultipleValue | null>(null);
  readonly placeholder = input('请选择');
  readonly clearable = input(false);
  readonly multiple = input(false);
  readonly valueChange = output<SelectSingleValue | SelectMultipleValue>();

  private readonly dict = inject(DictStore);

  readonly options = computed(() =>
    this.dict.byType(this.type()).map((row) => ({ label: row.label, value: row.value })),
  );

  ngOnInit(): void {
    void this.dict.ensureLoaded();
  }
}
