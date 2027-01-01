import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import {
  NavigationEnd,
  RouteReuseStrategy,
  Router,
  RouterLink,
  RouterOutlet,
} from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  TAvatar,
  TBadge,
  TButton,
  TDialog,
  TDivider,
  TDrawer,
  TDropdown,
  TInput,
  TMessageService,
  TSwitch,
} from '@tdesign-ng/components';
import type {
  DropdownClickEvent,
  DropdownOption,
  SwitchValue,
} from '@tdesign-ng/components';
import { TIcon, TD_ICON_NAMES } from '@tdesign-ng/icons';

import { environment } from '../../environments/environment';
import { AuthService } from '../core/auth.service';
import { I18nService } from '../core/i18n.service';
import type { LocaleCode } from '../core/i18n.service';
import { ApiResult, MenuNode } from '../core/models';
import { TabsReuseStrategy } from '../core/tabs-reuse.strategy';
import { HOME_PATH, TabsService } from '../core/tabs.service';
import type { TabItem } from '../core/tabs.service';
import { ThemeService } from '../core/theme.service';

const COLLAPSE_KEY = 'tdesign-admin.layout.collapsed';
const LOCK_KEY = 'tdesign-admin.lock';
const APP_TITLE = '芋道管理系统';
const MOBILE_QUERY = '(max-width: 767px)';

/** 隐藏菜单（visible=false）连同其子菜单一起不展示。 */
function visibleMenus(menus: MenuNode[]): MenuNode[] {
  return menus
    .filter((menu) => menu.visible)
    .map((menu) => ({
      ...menu,
      children: menu.children ? visibleMenus(menu.children) : [],
    }));
}

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

function readLockHash(): string | null {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { locked?: boolean; hash?: string };
    return parsed.locked === true && parsed.hash ? parsed.hash : null;
  } catch {
    return null;
  }
}

/** 锁屏密码做 SHA-256 摘要后存储，避免在本地缓存中保留明文密码。 */
async function digestPassword(value: string): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(value);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(unescape(encodeURIComponent(value)));
}

interface SearchItem {
  name: string;
  path: string;
}

/** 将后端菜单的 Element Plus / FontAwesome 图标映射到可用的 TDesign 图标。 */
const ICON_MAP: Record<string, string> = {
  'ep:tools': 'setting',
  'fa-solid:house-user': 'home',
  'ep:house': 'home',
  'fa:bars': 'menu',
  'ep:avatar': 'user',
  'ep:user': 'user',
  'ep:menu': 'menu',
  'fa:address-card': 'user',
  'fa:address-book-o': 'user',
  'ep:collection': 'folder',
  'ep:chat-dot-round': 'notification',
  'ep:message': 'mail',
  'fa:stack-exchange': 'share',
  'ep:connection': 'share',
  'fa:edit': 'edit',
  'fa-solid:mail-bulk': 'mail',
  'fa:universal-access': 'user',
  'fa:tag': 'tag',
  'ep:message-box': 'mail',
  'fa:archive': 'folder',
  'ep:takeaway-box': 'notification',
  'ep:document-copy': 'copy',
  'ep:position': 'location',
  'ep:promotion': 'share',
  'fa:dashcube': 'link',
  'fa:hdd-o': 'folder',
  'fa:key': 'lock-on',
  'fa:rocket': 'jump',
  'ep:set-up': 'setting',
  'fa:map-marker': 'location',
  'ep:monitor': 'browse',
  'ep:aim': 'star',
  'ep:bicycle': 'cart',
  'fa:tree': 'share',
  'fa:battery-3': 'time',
  'ep:calendar': 'calendar',
  'fa:power-off': 'stop',
  'ep:data-analysis': 'filter',
  'fa:wpforms': 'edit',
  'fa:fighter-jet': 'jump',
  'fa:tasks': 'check-circle',
  'ep:place': 'location',
  'ep:warning-filled': 'error-circle',
  'ep:files': 'file',
  'fa-solid:file-signature': 'file',
  'ep:upload-filled': 'upload',
  'fa-solid:tasks': 'check-circle',
  'fa:connectdevelop': 'setting',
  'fa-solid:box': 'folder',
  'fa:reddit-square': 'browse',
  'ep:coffee-cup': 'heart',
  'fa:eye': 'browse',
};

const TD_ICON_SET = new Set(TD_ICON_NAMES);

function resolveMenuIcon(icon?: string): string | null {
  if (!icon) return null;
  if (TD_ICON_SET.has(icon)) return icon;
  return ICON_MAP[icon] ?? 'menu';
}

interface FlyoutState {
  menu: MenuNode;
  top: number;
  left: number;
}

@Component({
  selector: 'app-admin-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    NgTemplateOutlet,
    FormsModule,
    TAvatar,
    TBadge,
    TButton,
    TDialog,
    TDivider,
    TDrawer,
    TDropdown,
    TInput,
    TSwitch,
    TIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin-layout">
      <aside
        class="layout-sidebar"
        [class.layout-sidebar--collapsed]="collapsedMenu()"
        [class.layout-sidebar--mobile-open]="isMobile() && mobileOpen()"
      >
        <a class="layout-logo" routerLink="/" (click)="mobileOpen.set(false)">
          <img class="layout-logo__img" src="logo.png" [alt]="title" />
          @if (!collapsedMenu()) {
            <span class="layout-logo__title">{{ title }}</span>
          }
        </a>

        <nav class="side-menu" [attr.aria-label]="t('layout.mainNavigation')">
          <ng-container
            [ngTemplateOutlet]="menuNodes"
            [ngTemplateOutletContext]="{ $implicit: menus(), level: 0 }"
          />
        </nav>
      </aside>

      @if (isMobile() && mobileOpen()) {
        <button
          type="button"
          class="layout-mask"
          [attr.aria-label]="t('layout.closeNavigation')"
          (click)="mobileOpen.set(false)"
        ></button>
      }

      @if (flyout(); as flyoutState) {
        <div
          class="side-menu-flyout"
          [style.top.px]="flyoutState.top"
          [style.left.px]="flyoutState.left"
          (mouseenter)="keepFlyout()"
          (mouseleave)="scheduleCloseFlyout()"
        >
          <ng-container
            [ngTemplateOutlet]="flyoutNodes"
            [ngTemplateOutletContext]="{ $implicit: flyoutState.menu.children ?? [], level: 1 }"
          />
        </div>
      }

      <ng-template #menuNodes let-items let-level="level">
        @for (item of items; track item.id) {
          @if (hasChildren(item)) {
            <div
              class="side-menu__group"
              (mouseenter)="openFlyout(item, $event)"
              (mouseleave)="scheduleCloseFlyout()"
            >
              <div
                class="side-menu__item side-menu__title"
                [class.side-menu__title--active]="isDescendantActive(item)"
                [style.paddingLeft.px]="itemPaddingLeft(level)"
                [attr.title]="collapsedMenu() && level === 0 ? item.name : null"
                (click)="onMenuTitleClick(item)"
              >
                @if (iconName(item.icon); as icon) {
                  <t-icon class="side-menu__icon" [name]="icon" />
                }
                <span class="side-menu__title-text">{{ item.name }}</span>
                <t-icon
                  class="side-menu__arrow"
                  [class.side-menu__arrow--open]="expanded().has(item.id)"
                  name="chevron-down"
                />
              </div>
              @if (!collapsedMenu() && expanded().has(item.id)) {
                <div class="side-menu__sub">
                  <ng-container
                    [ngTemplateOutlet]="menuNodes"
                    [ngTemplateOutletContext]="{ $implicit: item.children, level: level + 1 }"
                  />
                </div>
              }
            </div>
          } @else {
            <div
              class="side-menu__item"
              [class.side-menu__item--active]="activePath() === item.path"
              [style.paddingLeft.px]="itemPaddingLeft(level)"
              [attr.title]="collapsedMenu() && level === 0 ? item.name : null"
              (click)="navigate(item.path)"
            >
              @if (iconName(item.icon); as icon) {
                <t-icon class="side-menu__icon" [name]="icon" />
              }
              <span class="side-menu__title-text">{{ item.name }}</span>
            </div>
          }
        }
      </ng-template>

      <ng-template #flyoutNodes let-items let-level="level">
        @for (item of items; track item.id) {
          @if (hasChildren(item)) {
            <div class="side-menu-flyout__group">{{ item.name }}</div>
            <ng-container
              [ngTemplateOutlet]="flyoutNodes"
              [ngTemplateOutletContext]="{ $implicit: item.children, level: level + 1 }"
            />
          } @else {
            <div
              class="side-menu-flyout__item"
              [class.side-menu-flyout__item--active]="activePath() === item.path"
              [style.paddingLeft.px]="12 + (level - 1) * 12"
              (click)="navigate(item.path)"
            >
              @if (iconName(item.icon); as icon) {
                <t-icon [name]="icon" size="16px" />
              }
              <span>{{ item.name }}</span>
            </div>
          }
        }
      </ng-template>

      <div class="layout-main">
        <div class="layout-toolbar">
          <header class="topbar">
            <div class="topbar__left">
              <button
                type="button"
                class="header-action collapse-btn"
                [attr.aria-expanded]="sidebarOpen()"
                [attr.aria-label]="
                  sidebarOpen() ? t('layout.collapseNavigation') : t('layout.expandNavigation')
                "
                [title]="
                  sidebarOpen() ? t('layout.collapseNavigation') : t('layout.expandNavigation')
                "
                (click)="toggleSidebar()"
              >
                @if (sidebarOpen()) {
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 6h16M4 12h9M4 18h16" />
                    <path d="M20 9l-3 3 3 3" />
                  </svg>
                } @else {
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 6h16M11 12h9M4 18h16" />
                    <path d="M7 9l3 3-3 3" />
                  </svg>
                }
              </button>
              <nav class="breadcrumb" [attr.aria-label]="t('layout.breadcrumb')">
                @for (name of breadcrumbs(); track $index) {
                  <span
                    class="breadcrumb__item"
                    [class.breadcrumb__item--last]="$last"
                  >
                    {{ name }}
                  </span>
                  @if (!$last) {
                    <span class="breadcrumb__sep">/</span>
                  }
                }
              </nav>
            </div>

            <div class="topbar__right">
              <button
                type="button"
                class="header-action"
                [attr.aria-label]="t('layout.menuSearch')"
                [title]="t('layout.menuSearch')"
                (click)="openSearch()"
              >
                <t-icon name="search" size="18px" />
              </button>

              <t-dropdown
                [options]="sizeOptions()"
                trigger="click"
                placement="bottom-right"
                (click)="onSizeAction($event)"
              >
                <button
                  type="button"
                  class="header-action"
                  [attr.aria-label]="t('layout.switchSize')"
                  [title]="t('layout.switchSize')"
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 7V5h9v2M8.5 5v14M6.5 19h4M14 12v-1h5v1M16.5 11v8M15 19h3" />
                  </svg>
                </button>
              </t-dropdown>

              <t-dropdown
                [options]="localeDropdownOptions()"
                trigger="click"
                placement="bottom-right"
                (click)="onLocaleAction($event)"
              >
                <button
                  type="button"
                  class="header-action"
                  [attr.aria-label]="t('layout.switchLanguage')"
                  [title]="t('layout.switchLanguage')"
                >
                  <span class="header-lang">{{ locale() === 'en' ? 'EN' : '中' }}</span>
                </button>
              </t-dropdown>

              <button
                type="button"
                class="header-action"
                [title]="t('layout.message')"
                [attr.aria-label]="t('layout.message')"
                (click)="navigate('/system/notify/my')"
              >
                <t-badge [count]="unreadCount()" [maxCount]="99" size="small">
                  <t-icon name="notification" size="18px" />
                </t-badge>
              </button>

              <button
                type="button"
                class="header-action"
                [title]="t('layout.projectSetting')"
                [attr.aria-label]="t('layout.projectSetting')"
                (click)="settingVisible.set(true)"
              >
                <t-icon name="setting" size="18px" />
              </button>

              <div class="header-action header-theme-switch" [title]="t('layout.toggleDarkMode')">
                <t-switch
                  [value]="dark()"
                  [label]="darkLabel"
                  [attr.aria-label]="t('layout.toggleDarkMode')"
                  (valueChange)="onDarkChange($event)"
                />
              </div>

              <button
                type="button"
                class="header-action"
                [attr.aria-label]="
                  isFullscreen() ? t('layout.exitFullscreen') : t('layout.enterFullscreen')
                "
                [attr.aria-pressed]="isFullscreen()"
                [title]="isFullscreen() ? t('layout.exitFullscreen') : t('layout.enterFullscreen')"
                (click)="toggleFullscreen()"
              >
                @if (isFullscreen()) {
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                  </svg>
                } @else {
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                  </svg>
                }
              </button>

              <div class="header-action user-info">
                <t-dropdown
                  [options]="userOptions()"
                  trigger="click"
                  placement="bottom-right"
                  (click)="onUserAction($event)"
                >
                  <div class="user-info__trigger">
                    <t-avatar
                      shape="circle"
                      size="35px"
                      [image]="avatarUrl()"
                      [content]="avatarText()"
                      [hideOnLoadFailed]="true"
                    />
                    <span class="user-info__name">{{ user()?.nickname ?? 'Admin' }}</span>
                  </div>
                </t-dropdown>
              </div>
            </div>
          </header>

          <div class="tags-view">
            <button
              type="button"
              class="tags-view__tool tags-view__tool--first"
              [attr.aria-label]="t('layout.scrollTagsLeft')"
              [title]="t('layout.scrollTagsLeft')"
              (click)="scrollTags(-200)"
            >
              <t-icon name="arrow-left" />
            </button>
            <div class="tags-view__viewport">
              <div class="tags-view__list" #tagsWrap>
                @for (tab of tabs(); track tab.path) {
                  <div
                    class="tags-view__item"
                    [class.tags-view__item--active]="activePath() === tab.path"
                    [class.tags-view__item--closable]="tab.closable"
                    role="link"
                    tabindex="0"
                    (click)="selectTab(tab.path)"
                    (keydown.enter)="selectTab(tab.path)"
                    (auxclick)="onTagAuxClick($event, tab)"
                  >
                    <span class="tags-view__link">{{ tab.title }}</span>
                    @if (tab.closable) {
                      <button
                        type="button"
                        class="tags-view__close"
                        [attr.aria-label]="t('layout.closeTag', { title: tab.title })"
                        (click)="closeTab($event, tab.path)"
                      >
                        <t-icon name="close" size="13px" />
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
            <button
              type="button"
              class="tags-view__tool"
              [attr.aria-label]="t('layout.scrollTagsRight')"
              [title]="t('layout.scrollTagsRight')"
              (click)="scrollTags(200)"
            >
              <t-icon name="arrow-right" />
            </button>
            <button
              type="button"
              class="tags-view__tool"
              [attr.aria-label]="t('layout.refreshPage')"
              [title]="t('layout.refreshPage')"
              (click)="refreshActive()"
            >
              <t-icon name="refresh" />
            </button>
            <div class="tags-view__more">
              <t-dropdown
                [options]="tagMenuOptions()"
                trigger="click"
                placement="bottom-right"
                (click)="onTagMenu($event)"
              >
                <span
                  class="tags-view__tool"
                  role="button"
                  [attr.aria-label]="t('layout.moreTags')"
                  [title]="t('layout.moreTags')"
                >
                  <t-icon name="more" />
                </span>
              </t-dropdown>
            </div>
          </div>
        </div>

        <div class="layout-scroll">
          <div class="layout-page">
            <router-outlet />
          </div>
          <footer class="app-footer">Copyright ©2021-present {{ title }}</footer>
        </div>
      </div>

      <t-drawer
        [visible]="settingVisible()"
        [header]="t('layout.projectSetting')"
        placement="right"
        size="350px"
        [footer]="false"
        drawerClassName="setting-drawer"
        (visibleChange)="settingVisible.set($event)"
      >
        <div class="setting-panel">
          <t-divider>{{ t('setting.theme') }}</t-divider>
          <div class="setting-row setting-row--center">
            <t-switch
              [value]="dark()"
              [label]="darkLabel"
              [attr.aria-label]="t('layout.toggleDarkMode')"
              (valueChange)="onDarkChange($event)"
            />
          </div>

          <t-divider>{{ t('setting.systemTheme') }}</t-divider>
          <div class="color-picker">
            @for (color of brandOptions; track color) {
              <button
                type="button"
                class="color-picker__option"
                [class.color-picker__option--active]="brand() === color"
                [style.background]="color"
                [attr.aria-label]="color"
                [attr.aria-pressed]="brand() === color"
                (click)="setBrand(color)"
              >
                @if (brand() === color) {
                  <t-icon name="check" size="16px" />
                }
              </button>
            }
          </div>

          <t-divider>{{ t('setting.interfaceDisplay') }}</t-divider>
          <div class="setting-row">
            <span>{{ t('setting.compact') }}</span>
            <t-switch
              [value]="compact()"
              [attr.aria-label]="t('setting.compact')"
              (valueChange)="onCompactChange($event)"
            />
          </div>
        </div>
      </t-drawer>

      <t-dialog
        [visible]="logoutVisible()"
        [header]="t('user.logoutTitle')"
        theme="warning"
        [confirmBtn]="t('common.ok')"
        [cancelBtn]="t('common.cancel')"
        (visibleChange)="logoutVisible.set($event)"
        (confirm)="confirmLogout()"
      >
        {{ t('user.logoutMessage') }}
      </t-dialog>

      <t-dialog
        [visible]="searchVisible()"
        [header]="t('search.title')"
        [footer]="false"
        [width]="560"
        (visibleChange)="searchVisible.set($event)"
      >
        <div class="search-dialog">
          <t-input
            size="large"
            autofocus
            [placeholder]="t('search.placeholder')"
            [ngModel]="searchKeyword()"
            (ngModelChange)="searchKeyword.set($event)"
            (enter)="openFirstSearchResult()"
          />
          <div class="search-results">
            @if (searchResults().length) {
              @for (item of searchResults(); track item.path) {
                <button
                  type="button"
                  class="search-result"
                  (click)="selectSearchResult(item.path)"
                >
                  <span class="search-result__name">{{ item.name }}</span>
                  <span class="search-result__path">{{ item.path }}</span>
                </button>
              }
            } @else {
              <div class="search-empty">{{ t('layout.searchEmpty') }}</div>
            }
          </div>
        </div>
      </t-dialog>

      <t-dialog
        [visible]="lockDialogVisible()"
        [header]="t('lock.lockScreen')"
        [confirmBtn]="t('lock.lockButton')"
        [cancelBtn]="t('common.cancel')"
        (visibleChange)="lockDialogVisible.set($event)"
        (confirm)="confirmLock()"
      >
        <div class="lock-dialog">
          <div class="lock-dialog__user">
            <t-avatar
              shape="circle"
              size="48px"
              [image]="avatarUrl()"
              [content]="avatarText()"
              [hideOnLoadFailed]="true"
            />
            <span>{{ user()?.nickname ?? 'Admin' }}</span>
          </div>
          <t-input
            size="large"
            type="password"
            [placeholder]="t('lock.lockPlaceholder')"
            [ngModel]="lockPassword()"
            (ngModelChange)="lockPassword.set($event)"
            (enter)="confirmLock()"
          />
        </div>
      </t-dialog>

      @if (locked()) {
        <div
          class="lock-screen"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="t('lock.lockScreen')"
        >
          <div class="lock-screen__clock">
            <div class="lock-screen__time">{{ lockTime() }}</div>
            <div class="lock-screen__date">{{ lockDate() }}</div>
          </div>
          @if (!lockShowForm()) {
            <button type="button" class="lock-screen__hint" (click)="showUnlockForm()">
              {{ t('lock.unlockHint') }}
            </button>
          } @else {
            <div class="lock-screen__form">
              <t-avatar
                shape="circle"
                size="72px"
                [image]="avatarUrl()"
                [content]="avatarText()"
                [hideOnLoadFailed]="true"
              />
              <div class="lock-screen__name">{{ user()?.nickname ?? 'Admin' }}</div>
              <t-input
                class="lock-screen__input"
                size="large"
                type="password"
                autofocus
                [placeholder]="t('lock.placeholder')"
                [ngModel]="lockInput()"
                (ngModelChange)="onLockInput($event)"
                (enter)="unlock()"
              />
              @if (unlockError()) {
                <div class="lock-screen__error">{{ t('lock.message') }}</div>
              }
              <div class="lock-screen__actions">
                <t-button theme="primary" size="large" (click)="unlock()">
                  {{ t('lock.unlock') }}
                </t-button>
                <t-button size="large" variant="outline" (click)="backToLoginFromLock()">
                  {{ t('lock.backToLogin') }}
                </t-button>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class AdminLayoutComponent {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tabsService = inject(TabsService);
  private readonly theme = inject(ThemeService);
  private readonly i18n = inject(I18nService);
  private readonly message = inject(TMessageService);
  private readonly reuse = inject(RouteReuseStrategy) as TabsReuseStrategy;
  private readonly mobileQuery = window.matchMedia(MOBILE_QUERY);
  private flyoutTimer: ReturnType<typeof setTimeout> | null = null;
  private noticeSocket: WebSocket | null = null;

  readonly t = (key: string, params?: Record<string, string | number>) =>
    this.i18n.t(key, params);
  readonly title = APP_TITLE;
  readonly menus = computed(() => visibleMenus(this.auth.menus()));
  readonly user = this.auth.user;
  readonly tabs = this.tabsService.tabs;
  readonly activePath = this.tabsService.activePath;
  readonly dark = this.theme.dark;
  readonly compact = this.theme.compact;
  readonly brand = this.theme.brand;
  readonly brandOptions = this.theme.brandOptions;
  readonly darkLabel: [string, string] = ['☾', '☀'];
  readonly locale = this.i18n.locale;

  readonly localeDropdownOptions = computed<DropdownOption[]>(() =>
    this.i18n.localeOptions.map((item) => ({ content: item.label, value: item.value })),
  );

  readonly sizeOptions = computed<DropdownOption[]>(() => [
    {
      content: `${this.compact() ? '✓ ' : ''}${this.t('layout.sizeDefault')}`,
      value: 'default',
    },
    {
      content: `${!this.compact() ? '✓ ' : ''}${this.t('layout.sizeCompact')}`,
      value: 'compact',
    },
  ]);

  readonly isMobile = signal(this.mobileQuery.matches);
  readonly mobileOpen = signal(false);
  readonly collapsed = signal(readCollapsed());
  readonly settingVisible = signal(false);
  readonly logoutVisible = signal(false);
  readonly searchVisible = signal(false);
  readonly searchKeyword = signal('');
  readonly lockDialogVisible = signal(false);
  readonly lockPassword = signal('');
  readonly lockInput = signal('');
  readonly lockShowForm = signal(false);
  readonly unlockError = signal(false);
  readonly locked = signal(readLockHash() !== null);
  readonly now = signal(new Date());
  readonly isFullscreen = signal(false);
  readonly unreadCount = signal(0);
  readonly expanded = signal<ReadonlySet<number>>(new Set<number>());
  readonly flyout = signal<FlyoutState | null>(null);
  readonly tagsWrap = viewChild<ElementRef<HTMLElement>>('tagsWrap');

  readonly lockTime = computed(() =>
    new Intl.DateTimeFormat(this.i18n.lang(), {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(this.now()),
  );

  readonly lockDate = computed(() =>
    new Intl.DateTimeFormat(this.i18n.lang(), {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(this.now()),
  );

  /** 可搜索的叶子菜单（仅包含有路由地址的页面）。 */
  readonly searchItems = computed<SearchItem[]>(() => {
    const items: SearchItem[] = [];
    const walk = (nodes: MenuNode[]) => {
      for (const node of nodes) {
        if (node.children?.length) walk(node.children);
        else if (node.path) items.push({ name: node.name, path: node.path });
      }
    };
    walk(this.menus());
    return items;
  });

  readonly searchResults = computed<SearchItem[]>(() => {
    const keyword = this.searchKeyword().trim().toLowerCase();
    const items = this.searchItems();
    if (!keyword) return items.slice(0, 12);
    return items
      .filter(
        (item) =>
          item.name.toLowerCase().includes(keyword) ||
          item.path.toLowerCase().includes(keyword),
      )
      .slice(0, 20);
  });

  /** 侧栏是否处于折叠态（移动端抽屉展开时始终为展开样式）。 */
  readonly collapsedMenu = computed(() => !this.isMobile() && this.collapsed());
  /** 导航是否处于展开/可见状态，用于折叠按钮图标与 aria-expanded。 */
  readonly sidebarOpen = computed(() =>
    this.isMobile() ? this.mobileOpen() : !this.collapsed(),
  );

  readonly avatarText = computed(() => this.user()?.nickname?.slice(0, 1) ?? 'U');
  readonly avatarUrl = computed(() => this.user()?.avatar ?? '');

  readonly userOptions = computed<DropdownOption[]>(() => [
    { content: this.t('user.profile'), value: 'profile' },
    { content: this.t('user.notify'), value: 'my-notify' },
    { content: this.t('user.doc'), value: 'doc' },
    { content: this.t('user.lock'), value: 'lock', divider: true },
    { content: this.t('user.logout'), value: 'logout', divider: true },
  ]);

  readonly tagMenuOptions = computed<DropdownOption[]>(() => {
    const path = this.activePath();
    const tabs = this.tabs();
    const active = tabs.find((tab) => tab.path === path);
    const hasOtherClosable = tabs.some((tab) => tab.closable && tab.path !== path);
    const hasClosable = tabs.some((tab) => tab.closable);
    return [
      { content: this.t('tabs.refresh'), value: 'refresh' },
      {
        content: this.t('tabs.closeCurrent'),
        value: 'close-current',
        disabled: !active?.closable,
      },
      {
        content: this.t('tabs.closeOthers'),
        value: 'close-others',
        disabled: !hasOtherClosable,
        divider: true,
      },
      { content: this.t('tabs.closeAll'), value: 'close-all', disabled: !hasClosable },
    ];
  });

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
    const onMediaChange = (event: MediaQueryListEvent) => {
      this.isMobile.set(event.matches);
      if (!event.matches) this.mobileOpen.set(false);
      this.flyout.set(null);
    };
    this.mobileQuery.addEventListener('change', onMediaChange);

    const onFullscreenChange = () => {
      this.isFullscreen.set(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);

    const onKeydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        this.openSearch();
      }
    };
    window.addEventListener('keydown', onKeydown);
    const clockTimer = setInterval(() => this.now.set(new Date()), 1000);

    const onUnreadChanged = () => void this.loadUnreadCount();
    window.addEventListener('notify-unread-changed', onUnreadChanged);
    const unreadTimer = setInterval(() => void this.loadUnreadCount(), 120_000);

    this.destroyRef.onDestroy(() => {
      this.mobileQuery.removeEventListener('change', onMediaChange);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onKeydown);
      window.removeEventListener('notify-unread-changed', onUnreadChanged);
      clearInterval(clockTimer);
      clearInterval(unreadTimer);
      this.clearFlyoutTimer();
      this.noticeSocket?.close();
      this.noticeSocket = null;
    });

    void this.loadUnreadCount();
    this.connectNoticeSocket();

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        const path = this.normalizeUrl((event as NavigationEnd).urlAfterRedirects);
        // 刷新页签时经过的空页面，不登记页签也不改变激活态。
        if (path === '/__refresh') return;
        this.mobileOpen.set(false);
        this.flyout.set(null);
        this.tabsService.open(path, this.currentTitle());
        void this.loadUnreadCount();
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

    // 当前页签滚动到可视区域内，与参考实现一致取最近位移。
    afterRenderEffect(() => {
      this.activePath();
      this.tabs();
      const wrap = this.tagsWrap()?.nativeElement;
      const active = wrap?.querySelector<HTMLElement>('.tags-view__item--active');
      if (!wrap || !active) return;
      const wrapRect = wrap.getBoundingClientRect();
      const itemRect = active.getBoundingClientRect();
      const offset =
        itemRect.left < wrapRect.left
          ? itemRect.left - wrapRect.left
          : itemRect.right > wrapRect.right
            ? itemRect.right - wrapRect.right
            : 0;
      if (offset) wrap.scrollBy({ left: offset, behavior: 'smooth' });
    });
  }

  hasChildren(item: MenuNode): boolean {
    return !!item.children?.length;
  }

  itemPaddingLeft(level: number): number {
    return 20 + level * 20;
  }

  /** 后端图标可能是 Element Plus / FontAwesome 名称，未收录时退回 TDesign 通用图标。 */
  iconName(icon?: string): string | null {
    return resolveMenuIcon(icon);
  }

  isDescendantActive(item: MenuNode): boolean {
    const target = this.activePath();
    const walk = (nodes: MenuNode[]): boolean =>
      nodes.some(
        (node) =>
          node.path === target || (node.children?.length ? walk(node.children) : false),
      );
    return walk(item.children ?? []);
  }

  toggleExpand(id: number): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  onMenuTitleClick(item: MenuNode): void {
    if (this.collapsedMenu()) {
      const target = this.firstLeafPath(item);
      if (target) this.navigate(target);
      return;
    }
    this.toggleExpand(item.id);
  }

  /** 目录节点只负责展开，只有在路由表里注册过的页面才导航。 */
  navigate(path: string): void {
    this.mobileOpen.set(false);
    this.flyout.set(null);
    const routePath = path.replace(/^\/+/, '');
    const layoutRoute = this.router.config.find((route) => route.path === '');
    const exists = layoutRoute?.children?.some((route) => route.path === routePath);
    if (!exists) return;
    if (this.normalizeUrl(this.router.url) === path) return;
    void this.router.navigateByUrl(path);
  }

  toggleSidebar(): void {
    if (this.isMobile()) {
      this.mobileOpen.update((open) => !open);
      return;
    }
    this.flyout.set(null);
    this.collapsed.update((value) => {
      const next = !value;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        // 隐私模式下 localStorage 不可用时忽略
      }
      return next;
    });
  }

  openFlyout(item: MenuNode, event: MouseEvent): void {
    if (!this.collapsedMenu()) return;
    this.clearFlyoutTimer();
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const estimatedHeight = Math.min(320, this.countLeaves(item.children ?? []) * 46 + 16);
    const maxTop = Math.max(8, window.innerHeight - estimatedHeight - 8);
    this.flyout.set({
      menu: item,
      top: Math.min(rect.top, maxTop),
      left: rect.right + 4,
    });
  }

  keepFlyout(): void {
    this.clearFlyoutTimer();
  }

  scheduleCloseFlyout(): void {
    if (!this.flyout()) return;
    this.clearFlyoutTimer();
    this.flyoutTimer = setTimeout(() => this.flyout.set(null), 120);
  }

  onUserAction(event: DropdownClickEvent): void {
    const value = event.item.value;
    if (value === 'profile') {
      this.navigate('/user/profile');
      return;
    }
    if (value === 'my-notify') {
      this.navigate('/system/notify/my');
      return;
    }
    if (value === 'doc') {
      window.open('https://doc.iocoder.cn/');
      return;
    }
    if (value === 'lock') {
      this.lockPassword.set('');
      this.lockDialogVisible.set(true);
      return;
    }
    if (value === 'logout') {
      this.logoutVisible.set(true);
    }
  }

  onSizeAction(event: DropdownClickEvent): void {
    if (event.item.value === 'compact') this.theme.setCompact(true);
    else if (event.item.value === 'default') this.theme.setCompact(false);
  }

  onLocaleAction(event: DropdownClickEvent): void {
    const value = event.item.value;
    if (value === 'zh-CN' || value === 'en') {
      this.i18n.setLocale(value as LocaleCode);
    }
  }

  openSearch(): void {
    if (this.locked()) return;
    this.searchKeyword.set('');
    this.searchVisible.set(true);
  }

  selectSearchResult(path: string): void {
    this.searchVisible.set(false);
    this.navigate(path);
  }

  openFirstSearchResult(): void {
    const first = this.searchResults()[0];
    if (first) this.selectSearchResult(first.path);
  }

  showUnlockForm(): void {
    this.unlockError.set(false);
    this.lockInput.set('');
    this.lockShowForm.set(true);
  }

  onLockInput(value: string): void {
    this.lockInput.set(value);
    if (this.unlockError()) this.unlockError.set(false);
  }

  async confirmLock(): Promise<void> {
    const password = this.lockPassword();
    if (!password) {
      this.message.warning(this.t('lock.emptyPassword'));
      return;
    }
    try {
      const hash = await digestPassword(password);
      localStorage.setItem(LOCK_KEY, JSON.stringify({ locked: true, hash }));
      this.lockPassword.set('');
      this.lockDialogVisible.set(false);
      this.lockShowForm.set(false);
      this.lockInput.set('');
      this.unlockError.set(false);
      this.locked.set(true);
    } catch {
      this.message.error(this.t('lock.lockScreen'));
    }
  }

  async unlock(): Promise<void> {
    const savedHash = readLockHash();
    const password = this.lockInput();
    if (!savedHash || !password) {
      this.unlockError.set(true);
      return;
    }
    const hash = await digestPassword(password);
    if (hash !== savedHash) {
      this.unlockError.set(true);
      return;
    }
    localStorage.removeItem(LOCK_KEY);
    this.locked.set(false);
    this.lockShowForm.set(false);
    this.lockInput.set('');
    this.unlockError.set(false);
  }

  async backToLoginFromLock(): Promise<void> {
    localStorage.removeItem(LOCK_KEY);
    this.locked.set(false);
    this.unlockError.set(false);
    await this.confirmLogout();
  }

  private async loadUnreadCount(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<number>>('/admin-api/system/notify-message/get-unread-count'),
      );
      if (result.code === 0) this.unreadCount.set(Number(result.data) || 0);
    } catch {
      // 未读数量获取失败不打扰页面
    }
  }

  /**
   * 连接 /infra/ws，接收后端推送的公告（notice-push）。
   * 收到通知后刷新顶栏未读数并提示在线管理员；连接失败保持静默，不影响页面使用。
   */
  private connectNoticeSocket(): void {
    const token = this.auth.accessToken();
    if (!token || typeof WebSocket === 'undefined') {
      return;
    }
    try {
      const wsBase = environment.backendBase.replace(/^http/, 'ws');
      const socket = new WebSocket(
        `${wsBase}/infra/ws?token=${encodeURIComponent(token)}&clientId=admin-layout`,
      );
      this.noticeSocket = socket;
      socket.onmessage = (event) => {
        const envelope = this.parseSocketMessage(event.data);
        if (!envelope || envelope.type !== 'notice-push') return;
        let title = '';
        try {
          title = (JSON.parse(envelope.content) as { title?: string }).title ?? '';
        } catch {
          title = '';
        }
        this.message.info(this.t('user.noticePush', { title }));
        void this.loadUnreadCount();
      };
      socket.onclose = () => {
        this.noticeSocket = null;
      };
    } catch {
      this.noticeSocket = null;
    }
  }

  private parseSocketMessage(raw: unknown): { type: string; content: string } | null {
    if (typeof raw !== 'string') return null;
    try {
      const parsed = JSON.parse(raw) as { type?: unknown; content?: unknown };
      if (typeof parsed.type !== 'string') return null;
      return {
        type: parsed.type,
        content: typeof parsed.content === 'string' ? parsed.content : '',
      };
    } catch {
      return null;
    }
  }

  onTagMenu(event: DropdownClickEvent): void {
    switch (event.item.value) {
      case 'refresh':
        this.refreshActive();
        break;
      case 'close-current':
        this.closeCurrentTab();
        break;
      case 'close-others':
        this.tabsService
          .closeOthers(this.activePath())
          .forEach((path) => this.reuse.remove(path));
        break;
      case 'close-all':
        this.closeAllTabs();
        break;
    }
  }

  onTagAuxClick(event: MouseEvent, tab: TabItem): void {
    if (event.button !== 1) return;
    event.preventDefault();
    this.closeTab(event, tab.path);
  }

  onDarkChange(value: SwitchValue): void {
    if (typeof value === 'boolean') this.theme.setDark(value);
  }

  onCompactChange(value: SwitchValue): void {
    if (typeof value === 'boolean') this.theme.setCompact(value);
  }

  setBrand(color: string): void {
    this.theme.setBrand(color);
  }

  async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // 浏览器拒绝全屏请求时忽略
    }
  }

  selectTab(path: string): void {
    if (this.activePath() === path) return;
    void this.router.navigateByUrl(path);
  }

  closeTab(event: MouseEvent | KeyboardEvent, path: string): void {
    event.stopPropagation();
    const next = this.tabsService.close(path);
    if (next === null) return;
    this.reuse.remove(path);
    void this.router.navigateByUrl(next);
  }

  private closeCurrentTab(): void {
    const path = this.activePath();
    const next = this.tabsService.close(path);
    if (next === null) return;
    this.reuse.remove(path);
    void this.router.navigateByUrl(next);
  }

  private closeAllTabs(): void {
    const current = this.activePath();
    const removed = this.tabsService.closeAll();
    if (!removed.length) return;
    removed.forEach((path) => this.reuse.remove(path));
    if (current !== HOME_PATH) void this.router.navigateByUrl(HOME_PATH);
  }

  /** 销毁当前页面实例并重新进入，实现与原版刷新页签相同的无感刷新。 */
  refreshActive(): void {
    const path = this.activePath();
    if (!path) return;
    this.reuse.remove(path);
    this.reuse.skipNextStore(path);
    void this.router
      .navigateByUrl('/__refresh', { skipLocationChange: true })
      .then(() => this.router.navigateByUrl(path));
  }

  scrollTags(delta: number): void {
    const wrap = this.tagsWrap()?.nativeElement;
    wrap?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  async confirmLogout(): Promise<void> {
    this.logoutVisible.set(false);
    this.flyout.set(null);
    this.reuse.clear();
    this.tabsService.reset();
    try {
      localStorage.removeItem(LOCK_KEY);
    } catch {
      // 忽略本地缓存清理失败
    }
    this.locked.set(false);
    await this.auth.logout();
  }

  private firstLeafPath(node: MenuNode): string | null {
    if (!node.children?.length) return node.path || null;
    for (const child of node.children) {
      const path = this.firstLeafPath(child);
      if (path) return path;
    }
    return null;
  }

  private countLeaves(nodes: MenuNode[]): number {
    return nodes.reduce(
      (total, node) =>
        total + (node.children?.length ? this.countLeaves(node.children) : 1),
      0,
    );
  }

  private clearFlyoutTimer(): void {
    if (this.flyoutTimer) {
      clearTimeout(this.flyoutTimer);
      this.flyoutTimer = null;
    }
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
