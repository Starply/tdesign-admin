import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { environment } from '../../../../environments/environment';

/**
 * 外部监控页（Java 监控 / 链路追踪）。
 *
 * 这两个页面在原 Vue 版里就是 iframe 外链，后端本身没有对应接口；
 * 地址通过 environment 配置，未配置时展示说明而不是坏掉的 iframe。
 */
@Component({
  selector: 'app-infra-external-monitor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">{{ title() }}</h2>
          <p class="page-subtitle">{{ description() }}</p>
        </div>
        @if (url()) {
          <a class="link" [href]="url()" target="_blank" rel="noopener">新窗口打开</a>
        }
      </div>

      @if (safeUrl(); as src) {
        <div class="stat-card" style="padding: 0;">
          <iframe class="frame" [title]="title()" [src]="src"></iframe>
        </div>
      } @else {
        <div class="stat-card">
          <h3 class="empty-title">监控服务未配置</h3>
          <p class="empty-desc">
            原 Vue 版该页面通过 iframe 嵌入外部监控台，当前本机后端未部署对应服务。
            在 <code>apps/admin-web/src/environments/environment.ts</code> 中配置
            <code>{{ configKey }}</code> 后，本页会自动以 iframe 方式嵌入。
          </p>
          <p class="empty-desc">
            说明：芋道后端本身没有为这两个菜单提供 API，因此这里不做接口联调。
          </p>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .frame {
        width: 100%;
        height: calc(100vh - 220px);
        min-height: 560px;
        border: 0;
        border-radius: 8px;
        background: var(--app-card-bg);
      }

      .link {
        color: #0052d9;
        font-size: 13px;
      }

      .empty-title {
        margin: 0 0 8px;
        font-size: 16px;
      }

      .empty-desc {
        margin: 0 0 6px;
        color: var(--app-text-secondary);
        font-size: 13px;
        line-height: 1.8;
      }

      code {
        padding: 2px 6px;
        border-radius: 4px;
        background: var(--app-bg);
        font-size: 12px;
      }
    `,
  ],
})
export class InfraExternalMonitorComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);

  private readonly componentKey = String(this.route.snapshot.data['component'] ?? '');
  private readonly isSkywalking = this.componentKey.includes('skywalking');

  readonly title = computed(() => (this.isSkywalking ? '链路追踪' : 'Java 监控'));
  readonly description = computed(() =>
    this.isSkywalking
      ? 'SkyWalking 链路追踪控制台（iframe 外链，地址由环境配置提供）。'
      : 'Spring Boot Admin 应用监控台（iframe 外链，地址由环境配置提供）。',
  );
  readonly configKey = this.isSkywalking ? 'skywalkingUrl' : 'adminServerUrl';
  readonly url = computed(() =>
    this.isSkywalking ? environment.skywalkingUrl : environment.adminServerUrl,
  );

  readonly safeUrl = computed<SafeResourceUrl | null>(() => {
    const url = this.url();
    return url ? this.sanitizer.bypassSecurityTrustResourceUrl(url) : null;
  });
}
