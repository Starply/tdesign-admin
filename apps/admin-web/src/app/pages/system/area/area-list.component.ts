import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TInput,
  TMessageService,
  TTable,
  TTableCell,
} from '@tdesign-ng/components';
import type { TableColumn, TableTreeConfig } from '@tdesign-ng/components';

import { ApiResult, AreaNode } from '../../../core/models';

/** 按名称过滤，保留命中节点及其整条祖先链。 */
function filterAreaTree(nodes: AreaNode[], keyword: string): AreaNode[] {
  const result: AreaNode[] = [];
  for (const node of nodes) {
    const children = node.children?.length ? filterAreaTree(node.children, keyword) : [];
    if (node.name.includes(keyword) || children.length) {
      result.push({ ...node, children });
    }
  }
  return result;
}

function countAreaNodes(nodes: AreaNode[]): number {
  return nodes.reduce(
    (total, node) => total + 1 + (node.children?.length ? countAreaNodes(node.children) : 0),
    0,
  );
}

@Component({
  selector: 'app-area-list',
  imports: [FormsModule, TButton, TTable, TTableCell, TInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">地区管理</h2>
          <p class="page-subtitle">
            真实后端 /system/area 接口，查看省市区树形数据，并按 IP 查询归属地。
          </p>
        </div>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 200px;"
            placeholder="IP 地址，如 127.0.0.1"
            [ngModel]="ip()"
            (ngModelChange)="ip.set($event)"
            (enter)="queryIp()"
          />
          <t-button theme="primary" [loading]="ipLoading()" (click)="queryIp()">
            查询归属地
          </t-button>
          @if (ipResult()) {
            <span class="page-subtitle">归属地：{{ ipResult() }}</span>
          }
          <span class="spacer"></span>
          <t-input
            style="width: 200px;"
            placeholder="地区名称"
            [ngModel]="keyword()"
            (ngModelChange)="keyword.set($event)"
          />
          <span class="page-subtitle">共 {{ total() }} 个地区</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          maxHeight="calc(100vh - 400px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [tree]="treeConfig"
        >
          <ng-template tTableCell="id" let-row>
            {{ row.id }}
          </ng-template>
        </t-table>
      </div>
    </div>
  `,
})
export class AreaListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  private readonly areaTree = signal<AreaNode[]>([]);
  readonly keyword = signal('');
  readonly loading = signal(false);
  readonly total = signal(0);

  readonly ip = signal('');
  readonly ipLoading = signal(false);
  readonly ipResult = signal('');

  readonly treeConfig: TableTreeConfig = { childrenKey: 'children' };

  readonly rows = computed(() => {
    const keyword = this.keyword().trim();
    const tree = this.areaTree();
    return keyword ? filterAreaTree(tree, keyword) : tree;
  });

  readonly columns: TableColumn[] = [
    { colKey: 'name', title: '地区名称', width: 360 },
    { colKey: 'id', title: '地区编号', width: 180 },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<AreaNode[]>>('/admin-api/system/area/tree'),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.areaTree.set(result.data ?? []);
      this.total.set(countAreaNodes(result.data ?? []));
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载地区失败');
    } finally {
      this.loading.set(false);
    }
  }

  async queryIp(): Promise<void> {
    const ip = this.ip().trim();
    if (!ip) {
      this.message.warning('请输入 IP 地址');
      return;
    }

    this.ipLoading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<string>>('/admin-api/system/area/get-by-ip', {
          params: { ip },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '查询失败');
      this.ipResult.set(result.data);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '查询归属地失败');
    } finally {
      this.ipLoading.set(false);
    }
  }
}
