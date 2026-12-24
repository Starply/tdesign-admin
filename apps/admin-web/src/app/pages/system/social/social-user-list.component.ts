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
  TInput,
  TMessageService,
  TSelect,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import { ApiResult, PageResult, SocialUserRow } from '../../../core/models';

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
            (valueChange)="onQuerySocialTypeChange($event)"
          />
          <t-select
            style="width: 140px;"
            placeholder="用户类型"
            clearable
            [options]="userTypeOptions"
            [value]="queryUserType()"
            (valueChange)="onQueryUserTypeChange($event)"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          maxHeight="calc(100vh - 400px)"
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
export class SocialUserListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<SocialUserRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryNickname = signal('');
  readonly queryUserId = signal('');
  readonly querySocialType = signal<number | null>(null);
  readonly queryUserType = signal<number | null>(null);

  readonly deleteVisible = signal(false);
  readonly pendingDelete = signal<SocialUserRow | null>(null);

  readonly socialTypeOptions = [
    { label: '微信小程序', value: 10 },
    { label: '微信公众号', value: 11 },
    { label: '企业微信', value: 20 },
    { label: '钉钉', value: 21 },
    { label: '微信开放平台', value: 22 },
    { label: 'QQ', value: 23 },
    { label: '支付宝', value: 24 },
    { label: 'GitHub', value: 25 },
    { label: 'Gitee', value: 26 },
    { label: 'GitLab', value: 27 },
    { label: '飞书', value: 28 },
  ];

  readonly userTypeOptions = [
    { label: '会员', value: 1 },
    { label: '管理员', value: 2 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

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

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<SocialUserRow>>>(
          '/admin-api/system/social-user/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              nickname: this.queryNickname().trim(),
              userId: this.queryUserId().trim(),
              ...(this.querySocialType() == null
                ? {}
                : { socialType: this.querySocialType()! }),
              ...(this.queryUserType() == null
                ? {}
                : { userType: this.queryUserType()! }),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载三方用户失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryNickname.set('');
    this.queryUserId.set('');
    this.querySocialType.set(null);
    this.queryUserType.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  socialTypeLabel(type?: number): string {
    return this.socialTypeOptions.find((item) => item.value === type)?.label ?? '-';
  }

  userTypeLabel(type?: number): string {
    return this.userTypeOptions.find((item) => item.value === type)?.label ?? '-';
  }

  onQuerySocialTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.querySocialType.set(this.toNumberOrNull(value));
  }

  onQueryUserTypeChange(value: SelectSingleValue | SelectMultipleValue): void {
    this.queryUserType.set(this.toNumberOrNull(value));
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  askDelete(row: SocialUserRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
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
      this.message.error(error instanceof Error ? error.message : '解除绑定失败');
    }
  }

  private toNumberOrNull(value: SelectSingleValue | SelectMultipleValue): number | null {
    const single = Array.isArray(value) ? value[0] : value;
    return single == null || single === '' ? null : Number(single);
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
