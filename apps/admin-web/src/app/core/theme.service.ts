import { computed, effect, Injectable, signal } from '@angular/core';

export interface ThemeSettings {
  dark: boolean;
  compact: boolean;
  brand: string;
}

const STORAGE_KEY = 'tdesign-admin.theme';
/** TDesign 默认品牌蓝。 */
const TDESIGN_BRAND = '#0052d9';
/** TDesign 暗色模式下的品牌蓝（对齐 tdesign 暗色色阶 brand-color-8）。 */
const TDESIGN_DARK_BRAND = '#4582e6';
/** 旧版沿用的 Element 默认蓝，读取到后迁移为 TDesign 品牌蓝。 */
const LEGACY_ELEMENT_BRAND = '#409eff';
const DEFAULT_SETTINGS: ThemeSettings = {
  dark: false,
  compact: false,
  brand: TDESIGN_BRAND,
};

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
      brand:
        storedBrand.toLowerCase() === LEGACY_ELEMENT_BRAND
          ? DEFAULT_SETTINGS.brand
          : storedBrand,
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

  /** 系统主题色板：首项为 TDesign 默认品牌蓝，其余保留可选主题色。 */
  readonly brandOptions: readonly string[] = [
    TDESIGN_BRAND,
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

    const isTDesignDefault = settings.brand.toLowerCase() === TDESIGN_BRAND;
    const appBrand =
      isTDesignDefault && settings.dark ? TDESIGN_DARK_BRAND : settings.brand;
    root.style.setProperty('--app-brand', appBrand);

    if (isTDesignDefault) {
      // 默认品牌蓝直接使用 tdesign 自带亮/暗色阶（含 hover、active、focus、light），
      // 清掉之前的自定义覆盖，避免与 TDesign 语义不一致。
      for (const token of [
        '--td-brand-color',
        '--td-brand-color-hover',
        '--td-brand-color-active',
        '--td-brand-color-focus',
        '--td-brand-color-light',
      ]) {
        root.style.removeProperty(token);
      }
    } else {
      // 自定义主题色时同步 TDesign 品牌色变量，让按钮、开关、页码等组件跟随主题色。
      root.style.setProperty('--td-brand-color', settings.brand);
      root.style.setProperty(
        '--td-brand-color-hover',
        `color-mix(in srgb, ${settings.brand} 80%, #fff)`,
      );
      root.style.setProperty(
        '--td-brand-color-active',
        `color-mix(in srgb, ${settings.brand} 82%, #000)`,
      );
      root.style.setProperty(
        '--td-brand-color-focus',
        `color-mix(in srgb, ${settings.brand} 18%, #fff)`,
      );
      root.style.setProperty(
        '--td-brand-color-light',
        `color-mix(in srgb, ${settings.brand} 8%, #fff)`,
      );
    }
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...settings,
        brand: storedBrandForSettings(settings.brand),
      }),
    );
  }
}

/** 持久化时保持旧值迁移结果；原先的 Element 蓝统一存为 TDesign 默认蓝。 */
function storedBrandForSettings(brand: string): string {
  return brand.toLowerCase() === LEGACY_ELEMENT_BRAND ? TDESIGN_BRAND : brand;
}
