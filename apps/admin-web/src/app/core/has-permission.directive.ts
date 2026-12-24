import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';

import { AuthService } from './auth.service';

/**
 * 按权限点渲染内容：
 *
 * ```html
 * <t-button *hasPerm="'system:user:create'">新增用户</t-button>
 * ```
 *
 * 支持传入数组（满足任意一个即可）；权限在登录后异步到达，指令会随权限信号自动重建视图。
 */
@Directive({ selector: '[hasPerm]' })
export class HasPermDirective {
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly auth = inject(AuthService);

  readonly hasPerm = input.required<string | readonly string[]>();

  constructor() {
    effect(() => {
      const required = this.hasPerm();
      const list = Array.isArray(required) ? required : [required];
      const allowed = list.some((permission) => this.auth.hasPermission(permission));
      this.viewContainer.clear();
      if (allowed) this.viewContainer.createEmbeddedView(this.templateRef);
    });
  }
}
