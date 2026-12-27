import { inject, Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  DetachedRouteHandle,
  RouteReuseStrategy,
} from '@angular/router';

import { TabsService } from './tabs.service';

/** 页签路径 → 路由快照的唯一键（取各级路由 path 拼接）。 */
function routeKey(route: ActivatedRouteSnapshot): string {
  return route.pathFromRoot
    .filter((snapshot) => snapshot.routeConfig?.path)
    .map((snapshot) => snapshot.routeConfig!.path)
    .join('/')
    .replace(/^\/?/, '/');
}

/**
 * 多页签缓存策略：带 data.title 的页面组件在离开时保留实例，切回页签直接复用，
 * 从而保留查询条件、滚动位置和未提交的表单。关闭页签时由布局调用 remove 释放。
 */
@Injectable()
export class TabsReuseStrategy implements RouteReuseStrategy {
  private readonly handles = new Map<string, DetachedRouteHandle>();
  private readonly skipStore = new Set<string>();
  private readonly tabs = inject(TabsService);

  /** 刷新当前页签时跳过一次缓存，让离开的页面实例被销毁并在返回时重建。 */
  skipNextStore(path: string): void {
    this.skipStore.add(path);
  }

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    const key = routeKey(route);
    if (this.skipStore.delete(key)) return false;
    // 仅缓存仍处于打开状态的页签；关闭后的页面重新进入时创建新实例。
    return (
      !!route.data?.['title'] &&
      this.tabs.tabs().some((tab) => tab.path === key)
    );
  }

  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle | null): void {
    if (handle) this.handles.set(routeKey(route), handle);
  }

  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    return !!route.data?.['title'] && this.handles.has(routeKey(route));
  }

  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    return this.handles.get(routeKey(route)) ?? null;
  }

  shouldReuseRoute(
    future: ActivatedRouteSnapshot,
    current: ActivatedRouteSnapshot,
  ): boolean {
    return future.routeConfig === current.routeConfig;
  }

  /** 页签关闭后丢弃对应组件实例。 */
  remove(path: string): void {
    this.destroy(this.handles.get(path));
    this.handles.delete(path);
  }

  clear(): void {
    this.handles.forEach((handle) => this.destroy(handle));
    this.handles.clear();
  }

  private destroy(handle: DetachedRouteHandle | undefined): void {
    // RouterOutlet 的脱离句柄持有组件引用，主动销毁可释放订阅与定时器。
    const ref = (handle as { componentRef?: { destroy(): void } } | undefined)?.componentRef;
    ref?.destroy();
  }
}
