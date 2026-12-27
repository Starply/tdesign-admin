import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type { TableColumn } from '@tdesign-ng/components';

import { CrudPage } from '../../../core/crud-page';
import {
  ApiResult,
  Demo03CourseRow,
  Demo03GradeRow,
  Demo03StudentRow,
} from '../../../core/models';
import { BatchDeleteDialogComponent } from '../../../ui/batch-delete-dialog.component';

interface Demo03Form {
  name: string;
  sex: number;
  birthday: string;
  description: string;
}

const EMPTY_FORM: Demo03Form = {
  name: '',
  sex: 1,
  birthday: '',
  description: '',
};

const EMPTY_GRADE: Demo03GradeRow = { name: '', teacher: '' };

@Component({
  selector: 'app-infra-demo03-list',
  imports: [
    FormsModule,
    DatePipe,
    TButton,
    TTable,
    TTableCell,
    TTag,
    TDialog,
    TForm,
    TFormItem,
    TInput,
    TSelect,
    TTextarea,
    BatchDeleteDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h2 class="page-title">{{ title() }}</h2>
          <p class="page-subtitle">
            真实后端 {{ base() }} 接口，弹窗内同时维护学生、课程列表与成绩。
          </p>
        </div>
        <t-button theme="primary" (click)="openCreate()">新增学生</t-button>
      </div>

      <div class="stat-card">
        <div class="toolbar">
          <t-input
            style="width: 180px;"
            placeholder="姓名"
            [ngModel]="queryName()"
            (ngModelChange)="queryName.set($event)"
            (enter)="search()"
          />
          <t-select
            style="width: 130px;"
            placeholder="性别"
            clearable
            [options]="sexOptions"
            [value]="querySex()"
            (valueChange)="querySex.set(asNumber($event))"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <t-button variant="outline" [loading]="exporting()" (click)="exportData()">
            导出
          </t-button>
          <t-button
            variant="outline"
            theme="danger"
            [disabled]="!selectedRowKeys().length"
            (click)="askBatchDelete()"
          >
            批量删除
          </t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          [height]="tableHeight"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
          [selectedRowKeys]="selectedRowKeys()"
          (selectChange)="onSelectChange($event)"
          (pageChange)="onPageChange($event)"
        >
          <ng-template tTableCell="sex" let-row>
            <t-tag [theme]="row.sex === 1 ? 'primary' : 'warning'" variant="light">
              {{ sexLabel(row.sex) }}
            </t-tag>
          </ng-template>
          <ng-template tTableCell="birthday" let-row>
            {{ row.birthday | date: 'yyyy-MM-dd' }}
          </ng-template>
          <ng-template tTableCell="createTime" let-row>
            {{ row.createTime | date: 'yyyy-MM-dd HH:mm:ss' }}
          </ng-template>
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="primary" (click)="edit(row)">编辑</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="dialogVisible()"
      [header]="editingId() ? '编辑学生' : '新增学生'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="900"
      (visibleChange)="dialogVisible.set($event)"
      (confirm)="save()"
    >
      <t-form [labelWidth]="90">
        <t-form-item label="姓名" name="name">
          <t-input
            name="name"
            [ngModel]="form().name"
            (ngModelChange)="patchForm('name', $event)"
          />
        </t-form-item>
        <t-form-item label="性别" name="sex">
          <t-select
            [options]="sexOptions"
            [value]="form().sex"
            (valueChange)="patchForm('sex', asNumber($event) ?? 1)"
          />
        </t-form-item>
        <t-form-item label="生日" name="birthday">
          <t-input
            name="birthday"
            placeholder="格式：yyyy-MM-dd"
            [ngModel]="form().birthday"
            (ngModelChange)="patchForm('birthday', $event)"
          />
        </t-form-item>
        <t-form-item label="描述" name="description">
          <t-textarea
            name="description"
            [ngModel]="form().description"
            (ngModelChange)="patchForm('description', $event)"
          />
        </t-form-item>
      </t-form>

      <div class="section">
        <div class="section__header">
          <b>课程列表</b>
          <t-button size="small" variant="outline" (click)="addCourse()">新增课程</t-button>
        </div>
        @if (courses().length) {
          @for (course of courses(); track $index) {
            <div class="sub-row">
              <t-input
                placeholder="课程名称"
                [ngModel]="course.name"
                (ngModelChange)="patchCourse($index, 'name', $event)"
              />
              <t-input
                placeholder="分数"
                [ngModel]="course.score"
                (ngModelChange)="patchCourse($index, 'score', $event)"
              />
              <t-button variant="text" theme="danger" (click)="removeCourse($index)">
                删除
              </t-button>
            </div>
          }
        } @else {
          <p class="empty">暂无课程</p>
        }
      </div>

      <div class="section">
        <b>成绩</b>
        <div class="sub-row" style="margin-top: 12px;">
          <t-input
            placeholder="成绩名称"
            [ngModel]="grade().name"
            (ngModelChange)="patchGrade('name', $event)"
          />
          <t-input
            placeholder="老师"
            [ngModel]="grade().teacher"
            (ngModelChange)="patchGrade('teacher', $event)"
          />
        </div>
      </div>
    </t-dialog>

    <t-dialog
      [visible]="deleteVisible()"
      header="删除学生"
      theme="danger"
      [confirmBtn]="'删除'"
      (visibleChange)="deleteVisible.set($event)"
      (confirm)="confirmDelete()"
    >
      确认删除学生「{{ pendingDelete()?.name }}」吗？关联的课程与成绩会一并删除。
    </t-dialog>

    <app-batch-delete-dialog
      [visible]="batchDeleteVisible()"
      [entityName]="entityName"
      [count]="selectedRowKeys().length"
      [loading]="batchDeleting()"
      (visibleChange)="batchDeleteVisible.set($event)"
      (confirm)="confirmBatchDelete()"
    />
  `,
  styles: [
    `
      .section {
        margin-top: 16px;
        padding-top: 16px;
        border-top: 1px solid var(--app-card-border);
      }

      .section__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
      }

      .sub-row {
        display: grid;
        grid-template-columns: 2fr 1fr auto;
        gap: 8px;
        margin-bottom: 8px;
      }

      .empty {
        margin: 0;
        color: var(--app-text-placeholder);
        font-size: 12px;
      }
    `,
  ],
})
export class InfraDemo03ListComponent extends CrudPage<Demo03StudentRow, Demo03Form> {
  private readonly route = inject(ActivatedRoute);

  readonly variant = signal<'normal' | 'inner'>(
    String(this.route.snapshot.data['component'] ?? '').includes('inner') ? 'inner' : 'normal',
  );
  readonly base = signal(
    this.variant() === 'inner'
      ? '/admin-api/infra/demo03-student-inner'
      : '/admin-api/infra/demo03-student-normal',
  );
  readonly title = signal(
    this.variant() === 'inner' ? '主子表（内嵌）' : '主子表（标准）',
  );

  protected readonly pageUrl = `${this.base()}/page`;
  protected override readonly entityName = '学生';

  readonly queryName = signal('');
  readonly querySex = signal<number | null>(null);

  readonly courses = signal<Demo03CourseRow[]>([]);
  readonly grade = signal<Demo03GradeRow>({ ...EMPTY_GRADE });

  readonly sexOptions = [
    { label: '男', value: 1 },
    { label: '女', value: 2 },
  ];

  readonly columns: TableColumn[] = [
    { colKey: 'row-select', type: 'multiple', width: 46 },
    { colKey: 'id', title: '编号', width: 80 },
    { colKey: 'name', title: '姓名', width: 180 },
    { colKey: 'sex', title: '性别', width: 90 },
    { colKey: 'birthday', title: '生日', width: 130 },
    { colKey: 'description', title: '描述', width: 320, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 130, fixed: 'right' },
  ];

  override emptyForm(): Demo03Form {
    return { ...EMPTY_FORM };
  }

  protected override queryParams() {
    return {
      name: this.queryName().trim(),
      sex: this.querySex(),
    };
  }

  toForm(row: Demo03StudentRow): Demo03Form {
    return {
      name: row.name ?? '',
      sex: row.sex ?? 1,
      birthday: this.toDateText(row.birthday),
      description: row.description ?? '',
    };
  }

  protected override toPayload(form: Demo03Form): Record<string, unknown> {
    const grade = this.grade();
    return {
      name: form.name.trim(),
      sex: form.sex,
      birthday: this.toTimestamp(form.birthday),
      description: form.description,
      demo03Courses: this.courses()
        .filter((course) => course.name?.trim())
        .map((course) => ({
          ...(course.id == null ? {} : { id: course.id }),
          name: course.name.trim(),
          score: course.score ?? 0,
        })),
      demo03Grade:
        grade.name?.trim() || grade.teacher?.trim()
          ? {
              ...(grade.id == null ? {} : { id: grade.id }),
              name: grade.name?.trim() ?? '',
              teacher: grade.teacher?.trim() ?? '',
            }
          : null,
    };
  }

  protected override validateForm(form: Demo03Form): string | null {
    return form.name.trim() ? null : '姓名不能为空';
  }

  protected override resetQuery(): void {
    this.queryName.set('');
    this.querySex.set(null);
  }

  async exportData(): Promise<void> {
    await this.exportExcel(`${this.base()}/export-excel`, '学生列表.xlsx');
  }

  protected override async fetchDetail(row: Demo03StudentRow): Promise<Demo03StudentRow> {
    return row;
  }

  override openCreate(): void {
    this.courses.set([]);
    this.grade.set({ ...EMPTY_GRADE });
    super.openCreate();
  }

  override async edit(row: Demo03StudentRow): Promise<void> {
    this.courses.set([]);
    this.grade.set({ ...EMPTY_GRADE });
    await super.edit(row);
    await this.loadDetail(row.id);
  }

  async loadDetail(studentId: number): Promise<void> {
    try {
      const [courses, grade] = await Promise.all([
        firstValueFrom(
          this.http.get<ApiResult<Demo03CourseRow[]>>(
            `${this.base()}/demo03-course/list-by-student-id`,
            { params: { studentId } },
          ),
        ),
        firstValueFrom(
          this.http.get<ApiResult<Demo03GradeRow>>(
            `${this.base()}/demo03-grade/get-by-student-id`,
            { params: { studentId } },
          ),
        ),
      ]);
      if (courses.code === 0) this.courses.set(courses.data ?? []);
      if (grade.code === 0 && grade.data) this.grade.set(grade.data);
    } catch (error) {
      this.message.error(this.errorText(error, '加载子表数据失败'));
    }
  }

  sexLabel(sex?: number): string {
    return this.sexOptions.find((item) => item.value === sex)?.label ?? '-';
  }

  patchCourse(index: number, key: 'name' | 'score', value: string): void {
    this.courses.update((current) =>
      current.map((course, currentIndex) =>
        currentIndex === index
          ? { ...course, [key]: key === 'score' ? Number(value) || 0 : value }
          : course,
      ),
    );
  }

  addCourse(): void {
    this.courses.update((current) => [...current, { name: '', score: 0 }]);
  }

  removeCourse(index: number): void {
    this.courses.update((current) => current.filter((_, currentIndex) => currentIndex !== index));
  }

  patchGrade(key: 'name' | 'teacher', value: string): void {
    this.grade.update((current) => ({ ...current, [key]: value }));
  }

  private toDateText(timestamp?: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  private toTimestamp(text: string): number | null {
    if (!text.trim()) return null;
    const parsed = Date.parse(`${text.trim()}T00:00:00`);
    return Number.isNaN(parsed) ? null : parsed;
  }
}
