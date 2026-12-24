import {
  ChangeDetectionStrategy,
  Component,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  TButton,
  TInput,
  TSelect,
  TSwitch,
} from '@tdesign-ng/components';

type FieldType = 'input' | 'textarea' | 'number' | 'select' | 'switch' | 'date';

interface BuilderField {
  id: number;
  type: FieldType;
  label: string;
  options?: string;
}

const TYPE_LABELS: Record<FieldType, string> = {
  input: '输入框',
  textarea: '多行文本',
  number: '数字',
  select: '下拉选择',
  switch: '开关',
  date: '日期',
};

/**
 * 表单构建（原 Vue 版基于 form-create 的可视化拖拽）。
 *
 * Angular 版先用「点选组件 -> 配置标题 -> 实时预览 + 生成 Schema」的轻量实现占位，
 * 不引入 form-create；后续可替换为真正的设计器。
 */
@Component({
  selector: 'app-infra-build',
  imports: [FormsModule, TButton, TInput, TSelect, TSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">表单构建</h2>
          <p class="page-subtitle">
            轻量表单设计器：点选组件生成配置，实时预览并输出 JSON Schema。
          </p>
        </div>
        <div class="toolbar">
          <t-button variant="outline" (click)="clear()">清空</t-button>
        </div>
      </div>

      <div class="builder">
        <div class="stat-card palette">
          <h3 class="section-title">组件</h3>
          @for (item of palette; track item.type) {
            <t-button variant="outline" block (click)="addField(item.type)">
              {{ item.label }}
            </t-button>
          }
        </div>

        <div class="stat-card canvas">
          <h3 class="section-title">画布（{{ fields().length }} 个字段）</h3>
          @if (fields().length) {
            @for (field of fields(); track field.id) {
              <div class="field">
                <span class="field__type">{{ typeLabel(field.type) }}</span>
                <t-input
                  style="width: 220px;"
                  placeholder="字段标题"
                  [ngModel]="field.label"
                  (ngModelChange)="patchField(field.id, 'label', $event)"
                />
                @if (field.type === 'select') {
                  <t-input
                    style="width: 260px;"
                    placeholder="选项，逗号分隔"
                    [ngModel]="field.options"
                    (ngModelChange)="patchField(field.id, 'options', $event)"
                  />
                }
                <span class="spacer"></span>
                <t-button variant="text" theme="danger" (click)="removeField(field.id)">
                  删除
                </t-button>
              </div>
            }
          } @else {
            <p class="hint">左侧点选组件开始搭建表单。</p>
          }
        </div>
      </div>

      <div class="builder">
        <div class="stat-card">
          <h3 class="section-title">实时预览</h3>
          @if (fields().length) {
            @for (field of fields(); track field.id) {
              <div class="preview-row">
                <span class="preview-row__label">{{ field.label || '未命名字段' }}</span>
                @switch (field.type) {
                  @case ('textarea') {
                    <t-input style="width: 260px;" placeholder="请输入" />
                  }
                  @case ('number') {
                    <t-input style="width: 180px;" placeholder="0" />
                  }
                  @case ('select') {
                    <t-select
                      style="width: 220px;"
                      placeholder="请选择"
                      [options]="optionsOf(field)"
                    />
                  }
                  @case ('switch') {
                    <t-switch [value]="false" />
                  }
                  @case ('date') {
                    <t-input style="width: 200px;" placeholder="yyyy-MM-dd" />
                  }
                  @default {
                    <t-input style="width: 260px;" placeholder="请输入" />
                  }
                }
              </div>
            }
          } @else {
            <p class="hint">暂无字段</p>
          }
        </div>

        <div class="stat-card">
          <h3 class="section-title">JSON Schema</h3>
          <pre class="schema">{{ schema() }}</pre>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .builder {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }

      .palette {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .canvas {
        min-height: 220px;
      }

      .section-title {
        margin: 0 0 12px;
        font-size: 14px;
      }

      .field {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        border-bottom: 1px solid #f0f0f0;
      }

      .field__type {
        width: 80px;
        flex: none;
        color: var(--app-text-secondary);
        font-size: 12px;
      }

      .field .spacer {
        flex: 1;
      }

      .preview-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 0;
      }

      .preview-row__label {
        width: 120px;
        flex: none;
        color: var(--app-text-secondary);
        font-size: 13px;
      }

      .schema {
        max-height: 380px;
        margin: 0;
        padding: 12px;
        overflow: auto;
        border-radius: 6px;
        background: var(--app-bg);
        font-size: 12px;
        line-height: 1.6;
      }

      .hint {
        margin: 0;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }
    `,
  ],
})
export class InfraBuildComponent {
  readonly palette = [
    { type: 'input' as FieldType, label: '输入框' },
    { type: 'textarea' as FieldType, label: '多行文本' },
    { type: 'number' as FieldType, label: '数字' },
    { type: 'select' as FieldType, label: '下拉选择' },
    { type: 'switch' as FieldType, label: '开关' },
    { type: 'date' as FieldType, label: '日期' },
  ];

  readonly fields = signal<BuilderField[]>([]);

  readonly schema = computed(() => {
    const items = this.fields().map((field, index) => ({
      field: `field${index + 1}`,
      label: field.label || '未命名字段',
      type: field.type,
      ...(field.type === 'select'
        ? {
            options: (field.options ?? '')
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean)
              .map((item) => ({ label: item, value: item })),
          }
        : {}),
    }));
    return JSON.stringify({ fields: items }, null, 2);
  });

  private nextId = 1;

  typeLabel(type: FieldType): string {
    return TYPE_LABELS[type];
  }

  addField(type: FieldType): void {
    const label = TYPE_LABELS[type];
    this.fields.update((current) => [
      ...current,
      { id: this.nextId++, type, label, options: type === 'select' ? '选项一,选项二' : '' },
    ]);
  }

  removeField(id: number): void {
    this.fields.update((current) => current.filter((field) => field.id !== id));
  }

  patchField(id: number, key: 'label' | 'options', value: string): void {
    this.fields.update((current) =>
      current.map((field) => (field.id === id ? { ...field, [key]: value } : field)),
    );
  }

  optionsOf(field: BuilderField): { label: string; value: string }[] {
    return (field.options ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => ({ label: item, value: item }));
  }

  clear(): void {
    this.fields.set([]);
  }
}
