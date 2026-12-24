import {
  ChangeDetectionStrategy,
  Component,
  inject,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

import { environment } from '../../../../environments/environment';

/** API 接口（Swagger / Knife4j）文档页：直接 iframe 嵌入后端 doc.html。 */
@Component({
  selector: 'app-infra-swagger',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">API 接口</h2>
          <p class="page-subtitle">
            后端 Knife4j 文档，地址：{{ docUrl }}
          </p>
        </div>
        <a class="link" [href]="docUrl" target="_blank" rel="noopener">新窗口打开</a>
      </div>

      <div class="stat-card" style="padding: 0;">
        <iframe class="frame" title="API 接口文档" [src]="safeUrl"></iframe>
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
export class InfraSwaggerComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly docUrl = `${environment.backendBase}/doc.html`;
  readonly safeUrl: SafeResourceUrl =
    this.sanitizer.bypassSecurityTrustResourceUrl(this.docUrl);
}
