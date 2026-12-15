import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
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
    TMenu,
    TSubmenu,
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

        <t-menu
          theme="dark"
          [value]="activePath()"
        >
          <ng-container
            [ngTemplateOutlet]="menuNodes"
            [ngTemplateOutletContext]="{ $implicit: menus() }"
          />
        </t-menu>

        <ng-template #menuNodes let-items>
          @for (item of items; track item.id) {
            @if (item.children?.length) {
              <t-submenu [value]="item.path" [title]="item.name">
                <ng-container
                  [ngTemplateOutlet]="menuNodes"
                  [ngTemplateOutletContext]="{ $implicit: item.children }"
                />
              </t-submenu>
            } @else {
              <!-- 不用 t-menu-item：它的 click output 与 host click 同名，会抛错并阻断导航 -->
              <div
                class="t-menu__item"
                [class.t-is-active]="activePath() === item.path"
                role="menuitem"
                tabindex="0"
                (click)="navigate(item.path)"
                (keydown.enter)="navigate(item.path)"
              >
                <t-icon [name]="iconName(item.icon)" />
                <a class="t-menu__item-link" tabindex="-1">
                  <span class="t-menu__content">{{ item.name }}</span>
                </a>
              </div>
            }
          }
        </ng-template>

        <div class="sidebar__footer">PoC · tdesign-ng 0.3.0</div>
      </t-aside>

      <t-layout>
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
      </t-layout>
    </t-layout>
  `,
  styles: [
    `
      .shell {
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
        padding: 24px;
        background: #f5f7fa;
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
