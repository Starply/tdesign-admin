import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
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

interface StudentForm {
  name: string;
  sex: number;
  birthday: string;
  description: string;
}

const EMPTY_STUDENT: StudentForm = {
  name: '',
  sex: 1,
  birthday: '',
  description: '',
};

const STUDENT_BASE = '/admin-api/infra/demo03-student-erp';

@Component({
  selector: 'app-infra-demo03-erp-list',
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
          <h2 class="page-title">主子表（ERP）</h2>
          <p class="page-subtitle">
            真实后端 /infra/demo03-student-erp 接口，课程与成绩作为独立子表分页维护。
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
          <t-button theme="primary" (click)="search()">查询</t-button>
          <t-button variant="outline" (click)="reset()">重置</t-button>
          <span class="spacer"></span>
          <span class="page-subtitle">共 {{ total() }} 条</span>
        </div>
      </div>

      <div class="stat-card" style="padding: 0;">
        <t-table
          maxHeight="calc(100vh - 400px)"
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
              {{ row.sex === 1 ? '男' : '女' }}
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
            <t-button variant="text" theme="primary" (click)="openCourse(row)">课程</t-button>
            <t-button variant="text" theme="primary" (click)="openGrade(row)">成绩</t-button>
            <t-button variant="text" theme="danger" (click)="askDelete(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </div>

    <t-dialog
      [visible]="studentVisible()"
      [header]="editingId() ? '编辑学生' : '新增学生'"
      [confirmBtn]="'保存'"
      [confirmLoading]="saving()"
      [width]="680"
      (visibleChange)="studentVisible.set($event)"
      (confirm)="saveStudent()"
    >
      <t-form [labelWidth]="100">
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
    </t-dialog>

    <t-dialog
      [visible]="courseVisible()"
      [header]="'课程列表 · ' + (currentStudent()?.name ?? '')"
      [footer]="false"
      [width]="720"
      (visibleChange)="courseVisible.set($event)"
    >
      <div class="add-row">
        <t-input
          placeholder="课程名称"
          [ngModel]="newCourseName()"
          (ngModelChange)="newCourseName.set($event)"
        />
        <t-input
          placeholder="分数"
          [ngModel]="newCourseScore()"
          (ngModelChange)="newCourseScore.set($event)"
        />
        <t-button theme="primary" (click)="addCourse()">添加</t-button>
      </div>
      <div class="stat-card" style="padding: 0; margin-top: 12px;">
        <t-table
          rowKey="id"
          [data]="courses()"
          [columns]="courseColumns"
          [loading]="courseLoading()"
        >
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="danger" (click)="deleteCourse(row)">删除</t-button>
          </ng-template>
        </t-table>
      </div>
    </t-dialog>

    <t-dialog
      [visible]="gradeVisible()"
      [header]="'成绩 · ' + (currentStudent()?.name ?? '')"
      [footer]="false"
      [width]="720"
      (visibleChange)="gradeVisible.set($event)"
    >
      <div class="add-row">
        <t-input
          placeholder="成绩名称"
          [ngModel]="newGradeName()"
          (ngModelChange)="newGradeName.set($event)"
        />
        <t-input
          placeholder="老师"
          [ngModel]="newGradeTeacher()"
          (ngModelChange)="newGradeTeacher.set($event)"
        />
        <t-button theme="primary" (click)="addGrade()">添加</t-button>
      </div>
      <div class="stat-card" style="padding: 0; margin-top: 12px;">
        <t-table
          rowKey="id"
          [data]="grades()"
          [columns]="gradeColumns"
          [loading]="gradeLoading()"
        >
          <ng-template tTableCell="op" let-row>
            <t-button variant="text" theme="danger" (click)="deleteGrade(row)">删除</t-button>
          </ng-template>
        </t-table>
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
      确认删除学生「{{ pendingDelete()?.name }}」吗？
    </t-dialog>
  `,
  styles: [
    `
      .add-row {
        display: grid;
        grid-template-columns: 2fr 1fr auto;
        gap: 8px;
      }
    `,
  ],
})
export class InfraDemo03ErpListComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly message = inject(TMessageService);

  readonly rows = signal<Demo03StudentRow[]>([]);
  readonly total = signal(0);
  readonly pageNo = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);
  readonly queryName = signal('');

  readonly form = signal<StudentForm>({ ...EMPTY_STUDENT });
  readonly editingId = signal<number | null>(null);
  readonly studentVisible = signal(false);
  readonly saving = signal(false);
  readonly deleteVisible = signal(false);
  readonly pendingDelete = signal<Demo03StudentRow | null>(null);

  readonly currentStudent = signal<Demo03StudentRow | null>(null);
  readonly courses = signal<Demo03CourseRow[]>([]);
  readonly grades = signal<Demo03GradeRow[]>([]);
  readonly courseVisible = signal(false);
  readonly gradeVisible = signal(false);
  readonly courseLoading = signal(false);
  readonly gradeLoading = signal(false);
  readonly newCourseName = signal('');
  readonly newCourseScore = signal('');
  readonly newGradeName = signal('');
  readonly newGradeTeacher = signal('');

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
    { colKey: 'description', title: '描述', width: 300, ellipsis: true },
    { colKey: 'createTime', title: '创建时间', width: 170 },
    { colKey: 'op', title: '操作', width: 260, fixed: 'right' },
  ];

  readonly courseColumns: TableColumn[] = [
    { colKey: 'id', title: '编号', width: 100 },
    { colKey: 'name', title: '课程名称', width: 260 },
    { colKey: 'score', title: '分数', width: 120 },
    { colKey: 'op', title: '操作', width: 100 },
  ];

  readonly gradeColumns: TableColumn[] = [
    { colKey: 'id', title: '编号', width: 100 },
    { colKey: 'name', title: '成绩名称', width: 220 },
    { colKey: 'teacher', title: '老师', width: 220 },
    { colKey: 'op', title: '操作', width: 100 },
  ];

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<Demo03StudentRow>>>(`${STUDENT_BASE}/page`, {
          params: {
            pageNo: this.pageNo(),
            pageSize: this.pageSize(),
            name: this.queryName().trim(),
          },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.rows.set(result.data.list ?? []);
      this.total.set(result.data.total ?? 0);
      this.pagination.set({
        current: this.pageNo(),
        pageSize: this.pageSize(),
        total: this.total(),
        showJumper: true,
      });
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
    this.pageNo.set(1);
    void this.load();
  }

  onPageChange(event: TablePageChangeEvent): void {
    this.pageNo.set(event.pageInfo.current);
    this.pageSize.set(event.pageInfo.pageSize);
    void this.load();
  }

  patchForm<K extends keyof StudentForm>(key: K, value: StudentForm[K]): void {
    this.form.update((current) => ({ ...current, [key]: value }));
  }

  onFormSexChange(value: SelectSingleValue | SelectMultipleValue): void {
    const single = Array.isArray(value) ? value[0] : value;
    this.patchForm('sex', single == null || single === '' ? 1 : Number(single));
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form.set({ ...EMPTY_STUDENT });
    this.studentVisible.set(true);
  }

  edit(row: Demo03StudentRow): void {
    this.editingId.set(row.id);
    this.form.set({
      name: row.name ?? '',
      sex: row.sex ?? 1,
      birthday: this.toDateText(row.birthday),
      description: row.description ?? '',
    });
    this.studentVisible.set(true);
  }

  async saveStudent(): Promise<void> {
    const form = this.form();
    if (!form.name.trim()) {
      this.message.warning('姓名不能为空');
      return;
    }
    this.saving.set(true);
    try {
      const payload = {
        name: form.name.trim(),
        sex: form.sex,
        birthday: this.toTimestamp(form.birthday),
        description: form.description,
        ...(this.editingId() == null ? {} : { id: this.editingId() }),
      };
      const result = this.editingId()
        ? await firstValueFrom(
            this.http.put<ApiResult<boolean>>(`${STUDENT_BASE}/update`, payload),
          )
        : await firstValueFrom(
            this.http.post<ApiResult<number>>(`${STUDENT_BASE}/create`, payload),
          );
      if (result.code !== 0) throw new Error(result.msg ?? '保存失败');
      this.message.success(this.editingId() ? '学生已更新' : '学生已创建');
      this.studentVisible.set(false);
      await this.load();
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '保存学生失败');
    } finally {
      this.saving.set(false);
    }
  }

  async openCourse(row: Demo03StudentRow): Promise<void> {
    this.currentStudent.set(row);
    this.courseVisible.set(true);
    await this.loadCourses(row.id);
  }

  async loadCourses(studentId: number): Promise<void> {
    this.courseLoading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<Demo03CourseRow>>>(
          `${STUDENT_BASE}/demo03-course/page`,
          { params: { pageNo: 1, pageSize: 100, studentId } },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.courses.set(result.data.list ?? []);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载课程失败');
    } finally {
      this.courseLoading.set(false);
    }
  }

  async addCourse(): Promise<void> {
    const student = this.currentStudent();
    if (!student) return;
    if (!this.newCourseName().trim()) {
      this.message.warning('课程名称不能为空');
      return;
    }
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<number>>(`${STUDENT_BASE}/demo03-course/create`, {
          studentId: student.id,
          name: this.newCourseName().trim(),
          score: Number(this.newCourseScore()) || 0,
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '新增失败');
      this.newCourseName.set('');
      this.newCourseScore.set('');
      await this.loadCourses(student.id);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '新增课程失败');
    }
  }

  async deleteCourse(row: Demo03CourseRow): Promise<void> {
    const student = this.currentStudent();
    if (!student || row.id == null) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>(`${STUDENT_BASE}/demo03-course/delete`, {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      await this.loadCourses(student.id);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除课程失败');
    }
  }

  async openGrade(row: Demo03StudentRow): Promise<void> {
    this.currentStudent.set(row);
    this.gradeVisible.set(true);
    await this.loadGrades(row.id);
  }

  async loadGrades(studentId: number): Promise<void> {
    this.gradeLoading.set(true);
    try {
      const result = await firstValueFrom(
        this.http.get<ApiResult<PageResult<Demo03GradeRow>>>(
          `${STUDENT_BASE}/demo03-grade/page`,
          { params: { pageNo: 1, pageSize: 100, studentId } },
        ),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '加载失败');
      this.grades.set(result.data.list ?? []);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '加载成绩失败');
    } finally {
      this.gradeLoading.set(false);
    }
  }

  async addGrade(): Promise<void> {
    const student = this.currentStudent();
    if (!student) return;
    if (!this.newGradeName().trim()) {
      this.message.warning('成绩名称不能为空');
      return;
    }
    try {
      const result = await firstValueFrom(
        this.http.post<ApiResult<number>>(`${STUDENT_BASE}/demo03-grade/create`, {
          studentId: student.id,
          name: this.newGradeName().trim(),
          teacher: this.newGradeTeacher().trim(),
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '新增失败');
      this.newGradeName.set('');
      this.newGradeTeacher.set('');
      await this.loadGrades(student.id);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '新增成绩失败');
    }
  }

  async deleteGrade(row: Demo03GradeRow): Promise<void> {
    const student = this.currentStudent();
    if (!student || row.id == null) return;
    try {
      const result = await firstValueFrom(
        this.http.delete<ApiResult<boolean>>(`${STUDENT_BASE}/demo03-grade/delete`, {
          params: { id: row.id },
        }),
      );
      if (result.code !== 0) throw new Error(result.msg ?? '删除失败');
      await this.loadGrades(student.id);
    } catch (error) {
      this.message.error(error instanceof Error ? error.message : '删除成绩失败');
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
        this.http.delete<ApiResult<boolean>>(`${STUDENT_BASE}/delete`, {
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
