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
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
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
  TTag,
} from '@tdesign-ng/components';
import { TIcon, TD_ICON_NAMES } from '@tdesign-ng/icons';

import { AuthService } from '../core/auth.service';
import { MenuNode } from '../core/models';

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
    TAvatar,
    TButton,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <t-layout class="shell">
      <t-aside width="232px" class="sidebar">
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

      <t-layout class="shell-body">
        <t-header class="topbar">
          <div class="topbar__crumb">Angular 22 + tdesign-ng 可行性验证</div>
          <div class="topbar__right">
            <t-tag theme="success" variant="light">真实后端</t-tag>
            <t-avatar shape="circle" [content]="avatarText()" />
            <span class="topbar__user">{{ user()?.nickname }}</span>
            <t-button variant="text" theme="default" (click)="logout()">
              退出登录
            </t-button>
          </div>
        </t-header>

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
        min-height: 100vh;
      }

      .shell-body {
        min-height: 100vh;
      }

      .sidebar {
        display: flex;
        flex-direction: column;
        background: #001529;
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
        background: linear-gradient(135deg, #0052d9, #00a870);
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
        background: #0052d9;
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
        align-items: center;
        justify-content: space-between;
        padding: 0 24px;
        border-bottom: 1px solid #e7e9eb;
        background: #fff;
      }

      .topbar__crumb {
        color: #646a73;
        font-size: 13px;
      }

      .topbar__right {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .topbar__user {
        font-size: 13px;
      }

      .content {
        flex: 1;
        padding: 24px;
        background: #f5f7fa;
      }

      .app-footer {
        display: flex;
        height: 46px;
        flex: none;
        align-items: center;
        justify-content: center;
        gap: 12px;
        border-top: 1px solid #e7e9eb;
        background: #fff;
        color: #8f959e;
        font-size: 12px;
      }
    `,
  ],
})
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly menus = computed(() => visibleMenus(this.auth.menus()));
  readonly user = this.auth.user;
  readonly activePath = signal(this.normalizeUrl(this.router.url));
  readonly expanded = signal<ReadonlySet<number>>(new Set<number>());
  readonly avatarText = computed(() => this.user()?.nickname?.slice(0, 1) ?? 'U');

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        this.activePath.set(this.normalizeUrl((event as NavigationEnd).urlAfterRedirects));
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

  async logout(): Promise<void> {
    await this.auth.logout();
  }

  private normalizeUrl(url: string): string {
    const path = url.split('?')[0].replace(/\/+$/, '');
    return path || '/';
  }
}
