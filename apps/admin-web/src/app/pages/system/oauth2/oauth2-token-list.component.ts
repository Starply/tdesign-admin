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
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type { TableColumn, TablePageChangeEvent } from '@tdesign-ng/components';

import { ApiResult, OAuth2TokenRow, PageResult } from '../../../core/models';

@Component({
  selector: 'app-oauth2-token-list',
  imports: [FormsModule, DatePipe, TButton, TTable, TTableCell, TDialog, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">令牌管理</h2>
          <p class="page-subtitle">
            真实后端 /system/oauth2-token 接口，查看当前有效的访问令牌与刷新令牌。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="用户编号"
            [ngModel]="queryUserId()"
            (ngModelChange)="queryUserId.set($event)"
            (enter)="search()"
          />
          <t-input
            style="width: 200px;"
            placeholder="客户端编号"
            [ngModel]="queryClientId()"
            (ngModelChange)="queryClientId.set($event)"
            (enter)="search()"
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
          <ng-template tTableCell="accessToken" let-row>
            {{ shortToken(row.accessToken) }}
          </ng-template>
          <ng-template tTableCell="expiresTime" let-row>
            {{ row.expiresTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="showDetail(row)">详情</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="detailVisible()"
      header="令牌详情"
      [footer]="false"
      [width]="720"
      (visibleChange)="detailVisible.set($event)"
    >
      @if (selected(); as token) {
        <div class="detail">
          <div class="detail__row"><span>用户编号</span><b>{{ token.userId ?? '-' }}</b></div>
          <div class="detail__row"><span>用户类型</span><b>{{ token.userType ?? '-' }}</b></div>
          <div class="detail__row"><span>客户端编号</span><b>{{ token.clientId || '-' }}</b></div>
          <div class="detail__row"><span>访问令牌</span><b>{{ token.accessToken }}</b></div>
          <div class="detail__row"><span>刷新令牌</span><b>{{ token.refreshToken || '-' }}</b></div>
          <div class="detail__row"><span>过期时间</span><b>{{ formatTime(token.expiresTime) }}</b></div>
          <div class="detail__row"><span>创建时间</span><b>{{ formatTime(token.createTime) }}</b></div>
        </div>
      }
    </t-dialog>
  `,
  styles: [
    `
      .detail__row {
        display: flex;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid #f0f0f0;
        font-size: 13px;
      }

      .detail__row span {
        width: 96px;
        flex: none;
        color: #888;
      }

      .detail__row b {
        font-weight: 400;
        word-break: break-all;
      }
    `,
  ],
})
export class OAuth2TokenListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<OAuth2TokenRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryUserId = signal('');
  readonly queryClientId = signal('');

  readonly selected = signal<OAuth2TokenRow | null>(null);
  readonly detailVisible = signal(false);

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'userId', title: '用户编号', width: 110 },
    { colKey: 'userType', title: '用户类型', width: 100 },
    { colKey: 'clientId', title: '客户端编号', width: 200 },
    { colKey: 'accessToken', title: '访问令牌', width: 280, ellipsis: true },
    { colKey: 'expiresTime', title: '过期时间', width: 180 },
    { colKey: 'createTime', title: '创建时间', width: 180 },
    { colKey: 'op', title: '操作', width: 80, fixed: 'right' },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<OAuth2TokenRow>>>(
          '/admin-api/system/oauth2-token/page',
          {
            params: {
              pageNo: this.pageNo(),
              pageSize: this.pageSize(),
              userId: this.queryUserId().trim(),
              clientId: this.queryClientId().trim(),
            },
          },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载令牌失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryUserId.set('');
    this.queryClientId.set('');
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  shortToken(token?: string): string {
    if (!token) return '-';
    return token.length > 16 ? `${token.slice(0, 16)}...` : token;
  }

  formatTime(time?: number): string {
    return time ? new Date(time).toLocaleString('zh-CN', { hour12: false }) : '-';
  }

  showDetail(row: OAuth2TokenRow): void {
    this.selected.set(row);
    this.detailVisible.set(true);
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
