import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TMessageService,
  TTable,
  TTableCell,
  TTag,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { ApiResult, RedisMonitorInfo } from '../../../core/models';

@Component({
  selector: 'app-infra-redis',
  imports: [TButton, TTable, TTableCell, TTag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">Redis 监控</h2>
          <p class="page-subtitle">
            真实后端 /infra/redis/get-monitor-info 接口，展示 INFO、键数量与命令统计。
          </p>
        </div>
        <t-button theme="primary" [loading]="loading()" (click)="load()">刷新</t-button>
      </div>

      <div class="stat-grid">
        <div class="stat-card">
          <div class="stat-card__label">Redis 版本</div>
          <div class="stat-card__value">{{ info()['redis_version'] || '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">运行模式</div>
          <div class="stat-card__value">{{ modeLabel() }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">键数量</div>
          <div class="stat-card__value">{{ data()?.dbSize ?? '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">客户端连接</div>
          <div class="stat-card__value">{{ info()['connected_clients'] || '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">内存使用</div>
          <div class="stat-card__value">{{ info()['used_memory_human'] || '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">内存峰值</div>
          <div class="stat-card__value">{{ info()['used_memory_peak_human'] || '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">最大内存</div>
          <div class="stat-card__value">{{ info()['maxmemory_human'] || '-' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__label">命中率</div>
          <div class="stat-card__value">{{ hitRate() }}</div>
        </div>
      </div>

      <div class="stat-card">
        <h3 class="section-title">基础信息</h3>
        <div class="kv-grid">
          <div class="kv"><span>运行时长</span><b>{{ uptimeText() }}</b></div>
          <div class="kv"><span>端口</span><b>{{ info()['tcp_port'] || '-' }}</b></div>
          <div class="kv"><span>进程号</span><b>{{ info()['process_id'] || '-' }}</b></div>
          <div class="kv"><span>操作系统</span><b>{{ info()['os'] || '-' }}</b></div>
          <div class="kv">
            <span>累计连接数</span><b>{{ info()['total_connections_received'] || '-' }}</b>
          </div>
          <div class="kv">
            <span>累计命令数</span><b>{{ info()['total_commands_processed'] || '-' }}</b>
          </div>
          <div class="kv">
            <span>命中 / 未命中</span>
            <b>{{ info()['keyspace_hits'] || 0 }} / {{ info()['keyspace_misses'] || 0 }}</b>
          </div>
          <div class="kv">
            <span>过期键</span><b>{{ info()['expired_keys'] || 0 }}</b>
          </div>
        </div>
      </div>

      <div class="stat-card">
        <h3 class="section-title">持久化</h3>
        <div class="kv-grid">
          <div class="kv">
            <span>RDB 状态</span>
            <b>
              <t-tag
                [theme]="info()['rdb_last_bgsave_status'] === 'ok' ? 'success' : 'warning'"
                variant="light"
              >
                {{ info()['rdb_last_bgsave_status'] || '-' }}
              </t-tag>
            </b>
          </div>
          <div class="kv">
            <span>AOF</span>
            <b>
              <t-tag [theme]="info()['aof_enabled'] === '1' ? 'success' : 'default'" variant="light">
                {{ info()['aof_enabled'] === '1' ? '已开启' : '未开启' }}
              </t-tag>
            </b>
          </div>
          <div class="kv">
            <span>内存碎片率</span><b>{{ info()['mem_fragmentation_ratio'] || '-' }}</b>
          </div>
          <div class="kv">
            <span>淘汰键</span><b>{{ info()['evicted_keys'] || 0 }}</b>
          </div>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <div class="card-header">
          <h3 class="section-title" style="margin: 0;">命令统计（{{ commandStats().length }}）</h3>
        </div>
        <t-table
          height="calc(100vh - 420px)"
          rowKey="command"
          [data]="commandStats()"
          [columns]="columns"
          [loading]="loading()"
        >
          <ng-template tTableCell="avg" let-row>
            {{ avgUsec(row) }}
          </ng-template>
        </t-table>
      </div>

      <div class="stat-card">
        <h3 class="section-title">原始 INFO</h3>
        <pre class="raw">{{ rawInfo() }}</pre>
      </div>
    </div>
  `,
  styles: [
    `
      .section-title {
        margin: 0 0 12px;
        font-size: 14px;
      }

      .kv-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 12px 24px;
        font-size: 13px;
      }

      .kv span {
        display: inline-block;
        width: 120px;
        color: #888;
      }

      .kv b {
        font-weight: 400;
      }

      .card-header {
        padding: 16px 16px 12px;
      }

      .raw {
        max-height: 320px;
        margin: 0;
        padding: 12px;
        overflow: auto;
        border-radius: 6px;
        background: var(--app-bg);
        font-size: 12px;
        line-height: 1.6;
        white-space: pre-wrap;
        word-break: break-all;
      }
    `,
  ],
})
export class InfraRedisComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly data = signal<RedisMonitorInfo | null>(null);
  readonly loading = signal(false);

  readonly info = computed(() => this.data()?.info ?? {});
  readonly commandStats = computed(() =>
    [...(this.data()?.commandStats ?? [])].sort((a, b) => (b.calls ?? 0) - (a.calls ?? 0)),
  );

  readonly rawInfo = computed(() =>
    Object.entries(this.info())
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n'),
  );

  readonly modeLabel = computed(() => {
    const mode = this.info()['redis_mode'];
    if (mode === 'standalone') return '单机';
    if (mode === 'cluster') return '集群';
    if (mode === 'sentinel') return '哨兵';
    return mode || '-';
  });

  readonly hitRate = computed(() => {
    const hits = Number(this.info()['keyspace_hits'] ?? 0);
    const misses = Number(this.info()['keyspace_misses'] ?? 0);
    const total = hits + misses;
    if (!total) return '-';
    return `${((hits / total) * 100).toFixed(2)}%`;
  });

  readonly columns: TableColumn[] = [
    { colKey: 'command', title: '命令', width: 220 },
    { colKey: 'calls', title: '调用次数', width: 160 },
    { colKey: 'usec', title: '总耗时(μs)', width: 180 },
    { colKey: 'avg', title: '平均耗时(μs)', width: 180 },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<RedisMonitorInfo>>('/admin-api/infra/redis/get-monitor-info'),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.data.set(result.data);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载 Redis 监控信息失败');
    } finally {
      this.loading.set(false);
    }
  }

  uptimeText(): string {
    const seconds = Number(this.info()['uptime_in_seconds']);
    if (!Number.isFinite(seconds)) return '-';
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    return `${days} 天 ${hours} 时 ${minutes} 分 ${rest} 秒`;
  }

  avgUsec(row: { calls?: number; usec?: number }): string {
    if (!row.calls) return '-';
    return ((row.usec ?? 0) / row.calls).toFixed(2);
  }
}
