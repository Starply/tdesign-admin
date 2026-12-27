import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TInput,
  TSelect,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import { ApiResult, SocialUserRow } from '../../../core/models';

@Component({
  selector: 'app-social-user-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TDialog,
    TInput,
    TSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">三方用户</h2>
          <p class="page-subtitle">
            真实后端 /system/social-user 接口，查看会员与管理员绑定的社交平台账号。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="昵称"
            [ngModel]="queryNickname()"
            (ngModelChange)="queryNickname.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 160px;"
            placeholder="用户编号"
            [ngModel]="queryUserId()"
            (ngModelChange)="queryUserId.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 160px;"
            placeholder="社交平台"
            clearable
            [options]="socialTypeOptions"
            [value]="querySocialType()"
            (valueChange)="querySocialType.set(asNumber($event))"
          />
          <t-select
            style="width: 140px;"
            placeholder="用户类型"
            clearable
            [options]="userTypeOptions"
            [value]="queryUserType()"
            (valueChange)="queryUserType.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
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
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="socialType" let-row>
            {{ socialTypeLabel(row.socialType) }}
          </ng-template>
          <ng-template tTableCell="userType" let-row>
            {{ userTypeLabel(row.userType) }}
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">
              解除绑定
            </t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="deleteVisible()"
      header="解除绑定"
      theme="danger"
      [confirmBtn]="'解除绑定'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认解除「{{ pendingDelete()?.nickname }}」与{{ socialTypeLabel(pendingDelete()?.socialType) }}的绑定吗？
    </t-dialog>
  `,
})
export class SocialUserListComponent extends CrudPage<SocialUserRow, Record<string, never>> {
  protected readonly pageUrl = '/admin-api/system/social-user/page';
  protected readonly entityName = '绑定';

  readonly queryNickname = signal('');
  readonly queryUserId = signal('');
  readonly querySocialType = signal<number | null>(null);
  readonly queryUserType = signal<number | null>(null);

  readonly socialTypeOptions = [
    { label: 'QQ', value: 10 },
    { label: '钉钉', value: 20 },
    { label: '企业微信', value: 30 },
    { label: '微信公众号', value: 31 },
    { label: '微信开放平台', value: 32 },
    { label: '微信小程序', value: 34 },
    { label: 'GitHub', value: 40 },
    { label: 'Gitee', value: 50 },
    { label: '支付宝', value: 60 },
  ];

  readonly userTypeOptions = [
    { label: '会员', value: 1 },
    { label: '管理员', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'nickname', title: '昵称', width: 180 },
    { colKey: 'userId', title: '用户编号', width: 110 },
    { colKey: 'userType', title: '用户类型', width: 110 },
    { colKey: 'socialType', title: '社交平台', width: 140 },
    { colKey: 'openid', title: 'OpenID', width: 260, ellipsis: true },
    { colKey: 'unionid', title: 'UnionID', width: 260, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 120, fixed: 'right' },
  ];

  emptyForm(): Record<string, never> {
    return {};
  }

  toForm(): Record<string, never> {
    return {};
  }

  protected override toPayload(): Record<string, unknown> {
    return {};
  }

  protected override queryParams() {
    return {
      nickname: this.queryNickname().trim(),
      userId: this.queryUserId().trim(),
      socialType: this.querySocialType(),
      userType: this.queryUserType(),
    };
  }

  protected override resetQuery(): void {
    this.queryNickname.set('');
    this.queryUserId.set('');
    this.querySocialType.set(null);
    this.queryUserType.set(null);
  }

  socialTypeLabel(type?: number): string {
    return this.socialTypeOptions.find((item) => item.value === type)?.label ?? '-';
  }

  userTypeLabel(type?: number): string {
    return this.userTypeOptions.find((item) => item.value === type)?.label ?? '-';
  }

  override async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>('/admin-api/system/social-user/delete', {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '解除绑定失败');
      this.message.success('已解除绑定');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      if (this.rows().length === 1 && this.pageNo() > 1) {
        this.pageNo.update((n) => n - 1);
      }
      await this.load();
    } catch (error) {
      this.message.error(this.errorText(error, '解除绑定失败'));
    }
  }
}
