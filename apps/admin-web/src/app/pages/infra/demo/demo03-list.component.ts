import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import {
  TButton,
  TDialog,
  TForm,
  TFormItem,
  TInput,
  TMessageService,
  TSelect,
  TTable,
  TTableCell,
  TTag,
  TTextarea,
} from '@tdesign-ng/components';
import type {
  SelectMultipleValue,
  SelectSingleValue,
  TableColumn,
  TablePageChangeEvent,
} from '@tdesign-ng/components';

import {
  ApiResult,
  Demo03CourseRow,
  Demo03GradeRow,
  Demo03StudentRow,
  PageResult,
} from '../../../core/models';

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
            (valueChange)="onQuerySexChange($event)"
          />
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          height="calc(100vh - 420px)"
          rowKey="id"
          [data]="rows()"
          [columns]="columns"
          [loading]="loading()"
          [pagination]="pagination()"
          [disableDataPage]="true"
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
            (valueChange)="onFormSexChange($event)"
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
  `,
  styles: [
    `
      .section {
        margin-top: 16px;
        padding-top: 16px;
        border-top: 1px solid #f0f0f0;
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
export class InfraDemo03ListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly message = inject(TMessageService);

  readonly variant = signal<'normal' | 'inner'>('normal');
  readonly base = signal('/admin-api/infra/demo03-student-normal');
  readonly title = signal('主子表（标准）');

  readonly rows = signal<Demo03StudentRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly queryName = signal('');
  readonly querySex = signal<number | null>(null);

  readonly dialogVisible = signal(false);
  readonly deleteVisible = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly pendingDelete = signal<Demo03StudentRow | null>(null);
  readonly saving = signal(false);
  readonly form = signal<Demo03Form>({ ...EMPTY_FORM });
  readonly courses = signal<Demo03CourseRow[]>([]);
  readonly grade = signal<Demo03GradeRow>({ ...EMPTY_GRADE });

  readonly sexOptions = [
    { label: '男', value: 1 },
    { label: '女', value: 2 },
  ];

  readonly pagination = signal({
    current: 1,
    pageSize: 10,
    total: 0,
    showJumper: true,
  });

  readonly columns: TableColumn[] = [
    { colKey: 'id', title: '编号', width: 80 },
    { colKey: 'name', title: '姓名', width: 180 },
    { colKey: 'sex', title: '性别', width: 90 },
    { colKey: 'birthday', title: '生日', width: 130 },
    { colKey: 'description', title: '描述', width: 320, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 130, fixed: 'right' },
  ];

  ngOnInit(): void {
    const componentKey = String(this.route.snapshot.data['component'] ?? '');
    const isInner = componentKey.includes('inner');
    this.variant.set(isInner ? 'inner' : 'normal');
    this.base.set(
      isInner ? '/admin-api/infra/demo03-student-inner' : '/admin-api/infra/demo03-student-normal',
    );
    this.title.set(isInner ? '主子表（内嵌）' : '主子表（标准）');
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<Demo03StudentRow>>>(`${this.base()}/page`, {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            name: this.queryName().trim(),
            ...(this.querySex() == null ? {} : { sex: this.querySex()! }),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.syncPagination();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载学生列表失败');
    } finally {
      this.loading.set(false);
    }
  }

  search(): void {
    this.pageNo.set(1);
    void this.load();
  }

  reset(): void {
    this.queryName.set('');
    this.querySex.set(null);
    this.pageNo.set(1);
    void this.load();
  }

  sexLabel(sex?: number): string {
    return this.sexOptions.find((item) => item.value === sex)?.label ?? '-';
  }

  onQuerySexChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.querySex.set(single == null || single === '' ? null : Number(single));
  }

  onFormSexChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('sex', single == null || single === '' ? 1 : Number(single));
  }

  patchForm<K extends keyof Demo03Form>(key: K, value: Demo03Form[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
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

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_FORM });
    this.courses.set([]);
    this.grade.set({ ...EMPTY_GRADE });
    this.dialogVisible.set(true);
  }

  async edit(row: Demo03StudentRow): Promise<void> {
    this.editingId.set(row.id);
    this.form.set({
      name: row.name ?? '',
      sex: row.sex ?? 1,
      birthday: this.toDateText(row.birthday),
      description: row.description ?? '',
    });
    this.courses.set([]);
    this.grade.set({ ...EMPTY_GRADE });
    this.dialogVisible.set(true);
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
      this.message.error(error instanceof Error ? error.message : '加载子表数据失败');
    }
  }

  async save(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('姓名不能为空');
      return;
    }
    this.saving.set(true);
    try {
      const grade = this.grade();
      const payload = {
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
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>(`${this.base()}/update`, payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>(`${this.base()}/create`, payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '学生已更新' : '学生已创建');
      this.dialogVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存学生失败');
    } finally {
      this.saving.set(false);
    }
  }

  askDelete(row: Demo03StudentRow): void {
    this.pendingDelete.set(row);
    this.deleteVisible.set(true);
  }

  async confirmDelete(): Promise<void> {
    const row = this.pendingDelete();
    if (!row) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>(`${this.base()}/delete`, {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      this.message.success('学生已删除');
      this.deleteVisible.set(false);
      this.pendingDelete.set(null);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除学生失败');
    }
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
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

  private syncPagination(): void {
    this.pagination.set({
      current: this.pageNo(),
      pageSize: this.pageSize(),
      total: this.total(),
      showJumper: true,
    });
  }
}
