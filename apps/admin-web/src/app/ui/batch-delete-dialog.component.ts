import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TDialog } from '@tdesign-ng/components';

/** 批量删除二次确认弹窗：各 CRUD 页面复用，文案随实体名称与选中数量变化。 */
@Component({
  selector: 'app-batch-delete-dialog',
  imports: [TDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <t-dialog
      [visible]="visible()"
      [header]="'批量删除' + entityName()"
      theme="danger"
      [confirmBtn]="'删除'"
      [confirmLoading]="loading()"
      (visibleChange)="visibleChange.emit($event)"
      (confirm)="confirm.emit()"
    >
      确认删除选中的 {{ count() }} 个{{ entityName() }}吗？该操作不可恢复。
    </t-dialog>
  `,
})
export class BatchDeleteDialogComponent {
  readonly visible = input(false);
  readonly entityName = input('数据');
  readonly count = input(0);
  readonly loading = input(false);
  readonly visibleChange = output<boolean>();
  readonly confirm = output<void>();
}
