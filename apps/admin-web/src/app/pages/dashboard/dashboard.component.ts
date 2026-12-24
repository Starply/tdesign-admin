import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TButton, TMessageService, TTag } from '@tdesign-ng/components';

import { AuthService } from '../../core/auth.service';
import { ApiResult, MenuNode, PageResult } from '../../core/models';

interface StatItem {
  key: string;
  label: string;
  value: string;
  unit?: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, TButton, TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">工作台</h2>
          <p class="page-subtitle">
            当前用户：{{ auth.user()?.nickname || '-' }} ·
            角色：{{ auth.roles().join('、') || '-' }} ·
            菜单 {{ menuCount() }} 项 · 权限 {{ auth.permissions().length }} 条
          </p>
        </div>
        <div class="toolbar">
          <t-tag theme="primary" variant="light">Angular 22 / zoneless</t-tag>
          <t-button variant="outline" [loading]="loading()" (click)="load()">刷新数据</t-button>
        </div>
      </div>

      <div class="stat-grid">
        @for (stat of stats(); track stat.key) {
          <div class="stat-card">
            <div class="stat-card__label">{{ stat.label }}</div>
            <div class="stat-card__value">
              {{ stat.value }}<span class="unit">{{ stat.unit || '' }}</span>
            </div>
          </div>
        }
      </div>

      <div class="dashboard">
        <div class="stat-card">
          <h3 class="section-title">常用入口</h3>
          <div class="links">
            <a class="link" routerLink="/system/user">用户管理</a>
            <a class="link" routerLink="/system/role">角色管理</a>
            <a class="link" routerLink="/system/menu">菜单管理</a>
            <a class="link" routerLink="/system/tenant/list">租户管理</a>
            <a class="link" routerLink="/infra/config">配置管理</a>
            <a class="link" routerLink="/infra/job">定时任务</a>
            <a class="link" routerLink="/infra/codegen">代码生成</a>
            <a class="link" routerLink="/infra/api-error-log">错误日志</a>
            <a class="link" routerLink="/infra/monitors/redis">Redis 监控</a>
          </div>
        </div>

        <div class="stat-card">
          <h3 class="section-title">待关注</h3>
          <div class="todo">
            <div class="todo__item">
              <span>未处理的错误日志</span>
              <b class="todo__value todo__value--danger">{{ notHandledErrors() }}</b>
              <a class="link" routerLink="/infra/api-error-log">去处理</a>
            </div>
            <div class="todo__item">
              <span>已暂停的定时任务</span>
              <b class="todo__value">{{ pausedJobs() }}</b>
              <a class="link" routerLink="/infra/job">去查看</a>
            </div>
            <div class="todo__item">
              <span>当前主文件存储</span>
              <b class="todo__value">{{ masterStorage() }}</b>
              <a class="link" routerLink="/infra/file/file-config">去配置</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .unit {
        margin-left: 4px;
        color: var(--app-text-placeholder);
        font-size: 13px;
      }

      .dashboard {
        display: grid;
        grid-template-columns: 1.4fr 1fr;
        gap: 16px;
      }

      .section-title {
        margin: 0 0 12px;
        font-size: 15px;
      }

      .links {
        display: flex;
        flex-wrap: wrap;
        gap: 10px 18px;
      }

      .link {
        color: #0052d9;
        font-size: 13px;
        text-decoration: none;
      }

      .todo {
        display: flex;
        flex-direction: column;
        gap: 12px;
        font-size: 13px;
      }

      .todo__item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding-bottom: 10px;
        border-bottom: 1px solid #f0f0f0;
      }

      .todo__item span {
        width: 150px;
        color: var(--app-text-secondary);
      }

      .todo__value {
        flex: 1;
        font-size: 16px;
        font-weight: 500;
      }

      .todo__value--danger {
        color: #d54941;
      }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly loading = signal(false);
  readonly stats = signal<StatItem[]>([]);
  readonly notHandledErrors = signal('-');
  readonly pausedJobs = signal('-');
  readonly masterStorage = signal('-');

  ngOnInit(): void {
    void this.load();
  }

  menuCount(): number {
    const walk = (nodes: MenuNode[]): number =>
      nodes.reduce((total, node) => total + 1 + (node.children ? walk(node.children) : 0), 0);
    return walk(this.auth.menus());
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const [users, roles, depts, tenants, jobs, configs, files, errors] = await Promise.all([
        this.count('/admin-api/system/user/page'),
        this.count('/admin-api/system/role/page'),
        this.count('/admin-api/system/dept/list', {}, true),
        this.count('/admin-api/system/tenant/page'),
        this.count('/admin-api/infra/job/page'),
        this.count('/admin-api/infra/config/page'),
        this.count('/admin-api/infra/file/page'),
        this.count('/admin-api/infra/api-error-log/page', { processStatus: 0 }),
      ]);

      this.stats.set([
        { key: 'user', label: '用户总数', value: this.display(users), unit: '个' },
        { key: 'role', label: '角色总数', value: this.display(roles), unit: '个' },
        { key: 'dept', label: '部门总数', value: this.display(depts), unit: '个' },
        { key: 'tenant', label: '租户总数', value: this.display(tenants), unit: '个' },
        { key: 'job', label: '定时任务', value: this.display(jobs), unit: '个' },
        { key: 'config', label: '配置参数', value: this.display(configs), unit: '条' },
        { key: 'file', label: '已上传文件', value: this.display(files), unit: '个' },
        { key: 'error', label: '未处理错误日志', value: this.display(errors), unit: '条' },
      ]);

      this.notHandledErrors.set(this.display(errors));
      const paused = await this.count('/admin-api/infra/job/page', { status: 2 });
      this.pausedJobs.set(this.display(paused));
      await this.loadMasterStorage();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载工作台数据失败');
    } finally {
      this.loading.set(false);
    }
  }

  /** 拉取分页 total；list 接口返回数组时按数组长度统计。 */
  private async count(
    url: string,
    params: Record<string, string | number> = {},
    isList = false,
  ): Promise<number | null> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<unknown> | unknown[]>>(url, {
          params: { pageNo: 1, pageSize: 1, ...params },
        }),
      );
      if (result.code !== 0) return null;
      if (isList) return Array.isArray(result.data) ? result.data.length : null;
      const data = result.data as PageResult<unknown>;
      return typeof data?.total === 'number' ? data.total : null;
    } catch {
      return null;
    }
  }

  private display(value: number | null): string {
    return value == null ? '-' : String(value);
  }

  private async loadMasterStorage(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<{ name: string; master: boolean }>>>(
          '/admin-api/infra/file-config/page',
          { params: { pageNo: 1, pageSize: 50 } },
        ),
      );
      const master = result.code === 0 ? result.data.list?.find((row) => row.master) : null;
      this.masterStorage.set(master?.name ?? '未设置');
    } catch {
      this.masterStorage.set('-');
    }
  }
}
