import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NavigationEnd, RouteReuseStrategy, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  TAside,
  TAvatar,
  TButton,
  TContent,
  THeader,
  TLayout,
  TMenu,
  TSubmenu,
  TSelect,
  TTag,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
} from '@tdesign-ng/components';
import { TIcon, TD_ICON_NAMES } from '@tdesign-ng/icons';

import { AuthService } from '../core/auth.service';
import { MenuNode } from '../core/models';
import { TabsReuseStrategy } from '../core/tabs-reuse.strategy';
import { TabsService } from '../core/tabs.service';
import { ThemeService } from '../core/theme.service';

/** 隐藏菜单（visible=false）连同其子菜单一起不展示。 */
function visibleMenus(menus: MenuNode[]): MenuNode[] {
  return menus
    .filter((menu) => menu.visible)
    .map((menu) => ({
      ...menu,
      children: menu.children ? visibleMenus(menu.children) : [],
    }));
}

@Component({
  selector: 'app-admin-layout',
  imports: [
    RouterOutlet,
    NgTemplateOutlet,
    TLayout,
    TAside,
    THeader,
    TContent,
    TIcon,
    TTag,
    TSelect,
    TAvatar,
    TButton,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <t-layout class="shell">
      <t-aside width="232px" class="sidebar" [class.sidebar--open]="mobileOpen()">
        <div class="brand">
          <span class="brand__logo">Y</span>
          <div>
            <div class="brand__name">芋道管理后台</div>
            <div class="brand__sub">Angular 版</div>
          </div>
        </div>

        <nav class="side-menu">
          <ng-container
            [ngTemplateOutlet]="menuNodes"
            [ngTemplateOutletContext]="{ $implicit: menus(), level: 0 }"
          />
        </nav>

        <ng-template #menuNodes let-items let-level="level">
          @for (item of items; track item.id) {
            @if (item.children?.length) {
              <div
                class="side-menu__title"
                [style.paddingLeft.px]="12 + level * 14"
                (click)="toggleExpand(item.id)"
              >
                <span class="side-menu__text">{{ item.name }}</span>
                <span class="side-menu__arrow">
                  {{ expanded().has(item.id) ? '▾' : '▸' }}
                </span>
              </div>
              @if (expanded().has(item.id)) {
                <ng-container
                  [ngTemplateOutlet]="menuNodes"
                  [ngTemplateOutletContext]="{ $implicit: item.children, level: level + 1 }"
                />
              }
            } @else {
              <div
                class="side-menu__item"
                [class.side-menu__item--active]="activePath() === item.path"
                [style.paddingLeft.px]="12 + level * 14"
                (click)="navigate(item.path)"
              >
                <t-icon [name]="iconName(item.icon)" />
                <span class="side-menu__text">{{ item.name }}</span>
              </div>
            }
          }
        </ng-template>

        <div class="sidebar__footer">PoC · tdesign-ng 0.3.0</div>
      </t-aside>

      @if (mobileOpen()) {
        <div class="sidebar-mask" (click)="mobileOpen.set(false)"></div>
      }

      <t-layout class="shell-body">
        <t-header class="topbar">
          <div class="topbar__left">
            <span class="menu-toggle">
              <t-button
                variant="text"
                theme="default"
                aria-label="展开菜单"
                (click)="mobileOpen.set(!mobileOpen())"
              >
                <t-icon name="menu" />
              </t-button>
            </span>
            <nav class="topbar__crumb">
              @for (name of breadcrumbs(); track $index) {
                <span class="crumb">{{ name }}</span>
                @if (!$last) {
                  <span class="crumb__sep">/</span>
                }
              }
            </nav>
          </div>
          <div class="topbar__right">
            <t-select
              class="theme-select"
              [options]="brandOptions"
              [value]="brand()"
              (valueChange)="setBrand($event)"
            />
            <t-button variant="text" theme="default" (click)="toggleDark()">
              {{ dark() ? '亮色' : '暗色' }}
            </t-button>
            <t-button
              class="topbar__compact"
              variant="text"
              theme="default"
              (click)="toggleCompact()"
            >
              {{ compact() ? '标准' : '紧凑' }}
            </t-button>
            <t-tag class="topbar__tag" theme="success" variant="light">真实后端</t-tag>
            <t-avatar shape="circle" [content]="avatarText()" />
            <span class="topbar__user">{{ user()?.nickname }}</span>
            <t-button variant="text" theme="default" (click)="logout()">
              退出登录
            </t-button>
          </div>
        </t-header>

        <div class="tabbar">
          @for (tab of tabs(); track tab.path) {
            <div
              class="tab"
              [class.tab--active]="activePath() === tab.path"
              (click)="selectTab(tab.path)"
            >
              <span class="tab__title">{{ tab.title }}</span>
              @if (tab.closable) {
                <span
                  class="tab__close"
                  role="button"
                  aria-label="关闭页签"
                  (click)="closeTab(tab.path, $event)"
                >
                  ×
                </span>
              }
            </div>
          }
        </div>

        <t-content class="content">
          <router-outlet />
        </t-content>

        <footer class="app-footer">
          <span>© 2026 芋道管理后台 · Angular 版</span>
          <span>基于 tdesign-ng 构建</span>
        </footer>
      </t-layout>
    </t-layout>
  `,
  styles: [
    `
      .shell {
        height: 100vh;
        overflow: hidden;
      }

      .shell-body {
        height: 100vh;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
      }

      .sidebar {
        display: flex;
        height: 100vh;
        min-height: 0;
        flex: none;
        flex-direction: column;
        overflow: hidden;
        background: var(--app-sidebar-bg);
      }

      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 18px 16px;
        color: #fff;
      }

      .brand__logo {
        display: inline-flex;
        width: 34px;
        height: 34px;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        background: var(--app-brand);
        font-weight: 700;
      }

      .brand__name {
        font-size: 14px;
        font-weight: 600;
      }

      .brand__sub {
        color: rgb(255 255 255 / 55%);
        font-size: 12px;
      }

      .sidebar__footer {
        margin-top: auto;
        padding: 16px;
        color: rgb(255 255 255 / 40%);
        font-size: 12px;
      }

      .side-menu {
        --td-scrollbar-color: rgb(255 255 255 / 18%);
        --td-scrollbar-hover-color: rgb(255 255 255 / 35%);
        flex: 1;
        overflow-y: auto;
        padding-bottom: 12px;
      }

      .side-menu__title,
      .side-menu__item {
        display: flex;
        height: 40px;
        align-items: center;
        gap: 8px;
        padding-right: 12px;
        color: rgb(255 255 255 / 65%);
        font-size: 14px;
        cursor: pointer;
        user-select: none;
        transition: background 0.2s, color 0.2s;
      }

      .side-menu__title:hover,
      .side-menu__item:hover {
        background: rgb(255 255 255 / 8%);
        color: #fff;
      }

      .side-menu__item--active,
      .side-menu__item--active:hover {
        background: var(--app-brand);
        color: #fff;
      }

      .side-menu__text {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .side-menu__arrow {
        color: rgb(255 255 255 / 45%);
        font-size: 12px;
      }

      .topbar {
        display: flex;
        height: 60px;
        flex: none;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0 24px;
        border-bottom: 1px solid var(--app-card-border);
        background: var(--app-card-bg);
      }

      .topbar__left {
        display: flex;
        min-width: 0;
        flex: 1;
        align-items: center;
        gap: 8px;
      }

      .menu-toggle {
        display: none;
        flex: none;
      }

      .topbar__crumb {
        display: flex;
        min-width: 0;
        align-items: center;
        overflow: hidden;
        color: var(--app-text-secondary);
        font-size: 13px;
        white-space: nowrap;
      }

      .crumb {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .crumb__sep {
        flex: none;
        margin: 0 6px;
        color: var(--app-text-placeholder);
      }

      .sidebar-mask {
        display: none;
      }

      .tabbar {
        display: flex;
        height: 40px;
        flex: none;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        padding: 0 16px;
        border-bottom: 1px solid var(--app-card-border);
        background: var(--app-card-bg);
      }

      .tab {
        display: inline-flex;
        height: 28px;
        align-items: center;
        gap: 6px;
        padding: 0 10px;
        border: 1px solid var(--app-card-border);
        border-radius: 4px;
        background: var(--app-bg);
        color: var(--app-text-secondary);
        font-size: 13px;
        cursor: pointer;
        white-space: nowrap;
        transition: background 0.2s, color 0.2s, border-color 0.2s;
      }

      .tab:hover {
        color: var(--app-brand);
      }

      .tab--active,
      .tab--active:hover {
        border-color: var(--app-brand);
        background: color-mix(in srgb, var(--app-brand) 12%, var(--app-card-bg));
        color: var(--app-brand);
        font-weight: 500;
      }

      .tab__close {
        color: var(--app-text-placeholder);
        font-size: 13px;
        line-height: 1;
      }

      .tab__close:hover {
        color: #d54941;
      }

      .topbar__right {
        display: flex;
        flex: none;
        align-items: center;
        gap: 12px;
      }

      .theme-select {
        width: 118px;
      }

      .topbar__user {
        font-size: 13px;
      }

      .content {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 24px;
        background: var(--app-bg);
      }

      .app-footer {
        display: flex;
        height: 46px;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 12px;
        border-top: 1px solid var(--app-card-border);
        background: var(--app-card-bg);
        color: var(--app-text-placeholder);
        font-size: 12px;
      }

      @media (max-width: 1200px) {
        .topbar__tag,
        .topbar__user {
          display: none;
        }
      }

      @media (max-width: 1024px) {
        .sidebar {
          position: fixed;
          top: 0;
          bottom: 0;
          left: 0;
          z-index: 1001;
          transform: translateX(-100%);
          transition: transform 0.2s ease;
        }

        .sidebar--open {
          transform: translateX(0);
          box-shadow: 0 0 24px rgb(0 0 0 / 30%);
        }

        .sidebar-mask {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: block;
          background: rgb(0 0 0 / 45%);
        }

        .menu-toggle {
          display: inline-flex;
          align-items: center;
        }
      }

      @media (max-width: 768px) {
        .theme-select,
        .topbar__compact {
          display: none;
        }

        .topbar {
          padding: 0 12px;
        }

        .content {
          padding: 12px;
        }

        .app-footer {
          gap: 6px;
          font-size: 11px;
        }
      }
    `,
  ],
})
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tabsService = inject(TabsService);
  private readonly theme = inject(ThemeService);
  private readonly reuse = inject(RouteReuseStrategy) as TabsReuseStrategy;

  readonly menus = computed(() => visibleMenus(this.auth.menus()));
  readonly user = this.auth.user;
  readonly tabs = this.tabsService.tabs;
  readonly activePath = this.tabsService.activePath;
  readonly dark = this.theme.dark;
  readonly compact = this.theme.compact;
  readonly brand = this.theme.brand;
  readonly brandOptions = this.theme.brandOptions;
  readonly expanded = signal<ReadonlySet<number>>(new Set<number>());
  readonly mobileOpen = signal(false);
  readonly avatarText = computed(() => this.user()?.nickname?.slice(0, 1) ?? 'U');
  /** 当前页面在后端菜单树中的完整路径，作为顶栏面包屑。 */
  readonly breadcrumbs = computed(() => {
    const path = this.activePath();
    const walk = (nodes: MenuNode[], trail: string[]): string[] | null => {
      for (const node of nodes) {
        const next = [...trail, node.name];
        if (node.path === path) return next;
        if (node.children?.length) {
          const found = walk(node.children, next);
          if (found) return found;
        }
      }
      return null;
    };
    return (
      walk(this.menus(), []) ?? [
        this.tabs().find((tab) => tab.path === path)?.title ?? '',
      ]
    );
  });

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        const path = this.normalizeUrl((event as NavigationEnd).urlAfterRedirects);
        this.tabsService.open(path, this.currentTitle());
      });

    // 菜单加载或路由变化时，自动展开当前页面的所有上级目录。
    effect(() => {
      const path = this.activePath();
      const menus = this.menus();
      this.expanded.update((current) => {
        const next = new Set(current);
        const walk = (nodes: MenuNode[], ancestors: number[]): boolean => {
          for (const node of nodes) {
            if (node.path === path) {
              ancestors.forEach((id) => next.add(id));
              return true;
            }
            if (node.children?.length && walk(node.children, [...ancestors, node.id])) {
              return true;
            }
          }
          return false;
        };
        walk(menus, []);
        return next;
      });
    });
  }

  toggleExpand(id: number): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** 目录节点只负责展开，只有在路由表里注册过的页面才导航。 */
  navigate(path: string): void {
    this.mobileOpen.set(false);
    const routePath = path.replace(/^\/+/, '');
    const layoutRoute = this.router.config.find((route) => route.path === '');
    const exists = layoutRoute?.children?.some((route) => route.path === routePath);
    if (!exists) return;
    void this.router.navigateByUrl(path);
  }

  /** 后端图标可能是 Element Plus 名称，未收录时退回 TDesign 通用图标。 */
  iconName(icon?: string): string {
    return icon && TD_ICON_NAMES.includes(icon) ? icon : 'menu';
  }

  toggleDark(): void {
    this.theme.toggleDark();
  }

  toggleCompact(): void {
    this.theme.toggleCompact();
  }

  setBrand(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    if (typeof single === 'string') this.theme.setBrand(single);
  }

  selectTab(path: string): void {
    if (this.activePath() === path) return;
    void this.router.navigateByUrl(path);
  }

  closeTab(path: string, event: MouseEvent): void {
    event.stopPropagation();
    const next = this.tabsService.close(path);
    this.reuse.remove(path);
    if (next) void this.router.navigateByUrl(next);
  }

  async logout(): Promise<void> {
    this.reuse.clear();
    this.tabsService.reset();
    await this.auth.logout();
  }

  /** 取当前激活路由的 data.title 作为页签标题。 */
  private currentTitle(): string {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return (route.data?.['title'] as string) ?? '';
  }

  private normalizeUrl(url: string): string {
    const path = url.split('?')[0].replace(/\/+$/, '');
    return path || '/';
  }
}
