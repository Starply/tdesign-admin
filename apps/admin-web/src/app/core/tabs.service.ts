import { Injectable, signal } from '@angular/core';

export interface TabItem {
  /** 与路由一致的无查询串路径，如 /infra/config。 */
  path: string;
  title: string;
  closable: boolean;
}

export const HOME_PATH = '/dashboard';

const HOME_TAB: TabItem = { path: HOME_PATH, title: '工作台', closable: false };

/** 多页签状态：记录已打开页面、当前激活页签，并负责关闭后的落点计算。 */
@Injectable({ providedIn: 'root' })
export class TabsService {
  private readonly list = signal<TabItem[]>([HOME_TAB]);
  readonly tabs = this.list.asReadonly();
  readonly activePath = signal(HOME_TAB.path);

  /** 路由进入页面时登记页签；工作台常驻且不可关闭。 */
  open(path: string, title: string): void {
    if (!path || path === '/' || path.startsWith('/login')) return;
    this.activePath.set(path);
    if (this.list().some((tab) => tab.path === path)) return;
    this.list.update((tabs) => [
      ...tabs,
      { path, title: title || path, closable: path !== HOME_TAB.path },
    ]);
  }

  /** 关闭页签；关闭的是当前页签时返回下一个应跳转的路径。 */
  close(path: string): string | null {
    const tabs = this.list();
    const index = tabs.findIndex((tab) => tab.path === path);
    if (index < 0 || !tabs[index].closable) return null;
    const remaining = tabs.filter((tab) => tab.path !== path);
    this.list.set(remaining);
    if (this.activePath() !== path) return null;
    const target = remaining[index] ?? remaining[index - 1] ?? HOME_TAB;
    return target.path;
  }

  /** 关闭除指定页签外的其它可关闭页签，返回被关闭的路径。 */
  closeOthers(path: string): string[] {
    const tabs = this.list();
    const removed = tabs.filter((tab) => tab.closable && tab.path !== path);
    if (!removed.length) return [];
    this.list.set(tabs.filter((tab) => !removed.includes(tab)));
    return removed.map((tab) => tab.path);
  }

  /** 关闭全部可关闭页签，返回被关闭的路径，并回到工作台。 */
  closeAll(): string[] {
    const tabs = this.list();
    const removed = tabs.filter((tab) => tab.closable);
    if (!removed.length) return [];
    this.list.set(tabs.filter((tab) => !tab.closable));
    this.activePath.set(HOME_TAB.path);
    return removed.map((tab) => tab.path);
  }

  reset(): void {
    this.list.set([HOME_TAB]);
    this.activePath.set(HOME_TAB.path);
  }
}
