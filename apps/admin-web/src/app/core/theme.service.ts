import { computed, effect, Injectable, signal } from '@angular/core';

export interface ThemeSettings {
  dark: boolean;
  compact: boolean;
  brand: string;
}

const STORAGE_KEY = 'tdesign-admin.theme';
const DEFAULT_SETTINGS: ThemeSettings = {
  dark: false,
  compact: false,
  brand: '#409eff',
};

/** 旧版默认主题色，读取到旧默认值时迁移为新版默认值。 */
const LEGACY_DEFAULT_BRAND = '#0052d9';

function loadSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
    const storedBrand =
      typeof parsed.brand === 'string' ? parsed.brand : DEFAULT_SETTINGS.brand;
    return {
      dark: parsed.dark === true,
      compact: parsed.compact === true,
      brand: storedBrand === LEGACY_DEFAULT_BRAND ? DEFAULT_SETTINGS.brand : storedBrand,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * 主题与设计令牌：亮/暗色、紧凑密度、主题色。
 * 写入 :root 的 theme-mode / data-density 与 CSS 变量，TDesign 组件随之切换，
 * 状态保存在 localStorage，刷新后保持。
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly settings = signal<ThemeSettings>(loadSettings());

  readonly dark = computed(() => this.settings().dark);
  readonly compact = computed(() => this.settings().compact);
  readonly brand = computed(() => this.settings().brand);

  /** 与原版设置抽屉一致的系统主题色板。 */
  readonly brandOptions: readonly string[] = [
    '#409eff',
    '#5b5bd6',
    '#009688',
    '#536dfe',
    '#ff5c93',
    '#ee4f12',
    '#0096c7',
    '#9c27b0',
    '#ff9800',
  ];

  constructor() {
    // 立即应用一次，避免首帧闪烁；之后随信号变化自动同步。
    this.apply(this.settings());
    effect(() => this.apply(this.settings()));
  }

  toggleDark(): void {
    this.settings.update((settings) => ({ ...settings, dark: !settings.dark }));
  }

  setDark(dark: boolean): void {
    this.settings.update((settings) => ({ ...settings, dark }));
  }

  toggleCompact(): void {
    this.settings.update((settings) => ({ ...settings, compact: !settings.compact }));
  }

  setCompact(compact: boolean): void {
    this.settings.update((settings) => ({ ...settings, compact }));
  }

  setBrand(brand: string): void {
    if (!brand) return;
    this.settings.update((settings) => ({ ...settings, brand }));
  }

  private apply(settings: ThemeSettings): void {
    const root = document.documentElement;
    root.setAttribute('theme-mode', settings.dark ? 'dark' : 'light');
    root.dataset['density'] = settings.compact ? 'compact' : 'default';
    root.style.setProperty('--app-brand', settings.brand);
    // 同步 TDesign 品牌色变量，让按钮、开关、页码等组件跟随主题色。
    root.style.setProperty('--td-brand-color', settings.brand);
    root.style.setProperty(
      '--td-brand-color-hover',
      `color-mix(in srgb, ${settings.brand} 85%, #000)`,
    );
    root.style.setProperty(
      '--td-brand-color-active',
      `color-mix(in srgb, ${settings.brand} 75%, #000)`,
    );
    root.style.setProperty(
      '--td-brand-color-focus',
      `color-mix(in srgb, ${settings.brand} 18%, #fff)`,
    );
    root.style.setProperty(
      '--td-brand-color-light',
      `color-mix(in srgb, ${settings.brand} 12%, #fff)`,
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }
}
