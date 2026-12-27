import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
} from '@angular/core';
import { TDialog } from '@tdesign-ng/components';

import { I18nService } from '../core/i18n.service';

/** 批量删除二次确认弹窗：各 CRUD 页面复用，文案随实体名称与选中数量变化。 */
@Component({
  selector: 'app-batch-delete-dialog',
  imports: [TDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <t-dialog
      [visible]="visible()"
      [header]="i18n.t('crud.batchDeleteTitle', { entity: entityName() })"
      theme="danger"
      [confirmBtn]="i18n.t('crud.batchDeleteButton')"
      [confirmLoading]="loading()"
      (visibleChange)="visibleChange.emit($event)"
      (confirm)="confirm.emit()"
    >
      {{ i18n.t('crud.batchDeleteConfirm', { count: count(), entity: entityName() }) }}
    </t-dialog>
  `,
})
export class BatchDeleteDialogComponent {
  readonly i18n = inject(I18nService);
  readonly visible = input(false);
  readonly entityName = input('数据');
  readonly count = input(0);
  readonly loading = input(false);
  readonly visibleChange = output<boolean>();
  readonly confirm = output<void>();
}
