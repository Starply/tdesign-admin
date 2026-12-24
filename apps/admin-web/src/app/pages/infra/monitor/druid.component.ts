import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { environment } from '../../../../environments/environment';

/** MySQL 监控（Druid）页：iframe 嵌入后端内置的 Druid 控制台。 */
@Component({
  selector: 'app-infra-druid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">MySQL 监控</h2>
          <p class="page-subtitle">
            Druid 数据源监控台，地址：{{ druidUrl }}
          </p>
        </div>
        <a class="link" [href]="druidUrl" target="_blank" rel="noopener">新窗口打开</a>
      </div>

      <div class="stat-card" style="padding: 0;">
        <iframe class="frame" title="Druid 监控" [src]="safeUrl"></iframe>
      </div>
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
    `,
  ],
})
export class InfraDruidComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly druidUrl = `${environment.backendBase}/druid/index.html`;
  readonly safeUrl: SafeResourceUrl =
    this.sanitizer.bypassSecurityTrustResourceUrl(this.druidUrl);
}
