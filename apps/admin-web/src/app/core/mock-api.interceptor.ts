import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { delay, of, throwError } from 'rxjs';

import { MenuNode, UserRow, RoleRow, MenuRow, DeptRow, PostRow } from './models';
import { environment } from '../../environments/environment';

const MOCK_ACCESS_TOKEN = 'mock-access-token';
const MOCK_REFRESH_TOKEN = 'mock-refresh-token';
const MOCK_KEY = 'tdesign-admin:mock';

/** 默认关闭；访问 `?mock=1` 打开（写入 sessionStorage），`?mock=0` 关闭。 */
function mockEnabled(): boolean {
  if (environment.useMock) return true;

  const param = new URLSearchParams(location.search).get('mock');
  if (param === '1') {
    sessionStorage.setItem(MOCK_KEY, 'on');
    return true;
  }
  if (param === '0') {
    sessionStorage.removeItem(MOCK_KEY);
    return false;
  }
  return sessionStorage.getItem(MOCK_KEY) === 'on';
}

const MENUS: MenuNode[] = [
  {
    id: 1,
    name: '工作台',
    path: '/dashboard',
    icon: 'home',
    component: 'dashboard/index',
    visible: true,
  },
  {
    id: 2,
    name: '系统管理',
    path: '/system',
    icon: 'setting',
    visible: true,
    children: [
      {
        id: 21,
        name: '用户管理',
        path: '/system/user',
        icon: 'user',
        component: 'system/user/index',
        visible: true,
      },
      {
        id: 22,
        name: '角色管理',
        path: '/system/role',
        icon: 'user',
        component: 'system/role/index',
        visible: true,
      },
      {
        id: 23,
        name: '菜单管理',
        path: '/system/menu',
        icon: 'menu',
        component: 'system/menu/index',
        visible: true,
      },
      {
        id: 24,
        name: '部门管理',
        path: '/system/dept',
        icon: 'organization',
        component: 'system/dept/index',
        visible: true,
      },
      {
        id: 25,
        name: '岗位管理',
        path: '/system/post',
        icon: 'user-circle',
        component: 'system/post/index',
        visible: true,
      },
    ],
  },
];

const USERS: UserRow[] = Array.from({ length: 23 }, (_, index) => ({
  id: index + 1,
  username: `user${String(index + 1).padStart(2, '0')}`,
  nickname: `测试用户 ${index + 1}`,
  deptName: index % 3 === 0 ? '研发部' : index % 3 === 1 ? '产品部' : '运营部',
  mobile: `1380000${String(index + 1).padStart(4, '0')}`,
  status: index % 5 === 4 ? 1 : 0,
  createTime: Date.parse(`2026-11-${String((index % 28) + 1).padStart(2, '0')}T10:00:00+08:00`),
}));

const ROLES: RoleRow[] = [
  { id: 1, name: '超级管理员', code: 'super_admin', sort: 1, status: 0, createTime: Date.parse('2026-01-01T00:00:00+08:00') },
  { id: 2, name: '系统管理员', code: 'system_admin', sort: 2, status: 0, createTime: Date.parse('2026-01-02T00:00:00+08:00') },
  { id: 3, name: '普通角色', code: 'common', sort: 3, status: 0, createTime: Date.parse('2026-01-03T00:00:00+08:00') },
  { id: 4, name: '访客', code: 'guest', sort: 4, status: 1, createTime: Date.parse('2026-01-04T00:00:00+08:00') },
];

const MENU_TREE: MenuRow[] = [
  {
    id: 1,
    name: '工作台',
    type: 2,
    sort: 1,
    parentId: 0,
    path: '/dashboard',
    icon: 'home',
    component: 'dashboard/index',
    status: 0,
    visible: true,
    createTime: Date.parse('2026-01-01T00:00:00+08:00'),
  },
  {
    id: 2,
    name: '系统管理',
    type: 1,
    sort: 2,
    parentId: 0,
    path: '/system',
    icon: 'setting',
    status: 0,
    visible: true,
    createTime: Date.parse('2026-01-01T00:00:00+08:00'),
    children: [
      {
        id: 21,
        name: '用户管理',
        type: 2,
        sort: 1,
        parentId: 2,
        path: 'user',
        component: 'system/user/index',
        permission: 'system:user:query',
        icon: 'user',
        status: 0,
        visible: true,
        children: [
          {
            id: 211,
            name: '用户新增',
            type: 3,
            sort: 1,
            parentId: 21,
            permission: 'system:user:create',
            status: 0,
            visible: true,
          },
        ],
      },
      {
        id: 22,
        name: '角色管理',
        type: 2,
        sort: 2,
        parentId: 2,
        path: 'role',
        component: 'system/role/index',
        permission: 'system:role:query',
        icon: 'user',
        status: 0,
        visible: true,
      },
      {
        id: 23,
        name: '菜单管理',
        type: 2,
        sort: 3,
        parentId: 2,
        path: 'menu',
        component: 'system/menu/index',
        permission: 'system:menu:query',
        icon: 'menu',
        status: 0,
        visible: true,
      },
      {
        id: 24,
        name: '部门管理',
        type: 2,
        sort: 4,
        parentId: 2,
        path: 'dept',
        component: 'system/dept/index',
        permission: 'system:dept:query',
        icon: 'organization',
        status: 0,
        visible: true,
      },
      {
        id: 25,
        name: '岗位管理',
        type: 2,
        sort: 5,
        parentId: 2,
        path: 'post',
        component: 'system/post/index',
        permission: 'system:post:query',
        icon: 'user-circle',
        status: 0,
        visible: true,
      },
    ],
  },
];

const DEPT_TREE: DeptRow[] = [
  {
    id: 100,
    name: '芋道源码',
    parentId: 0,
    sort: 1,
    leaderUserId: 1,
    phone: '021-88888888',
    email: 'admin@example.com',
    status: 0,
    createTime: Date.parse('2026-01-01T00:00:00+08:00'),
    children: [
      {
        id: 101,
        name: '研发部',
        parentId: 100,
        sort: 1,
        leaderUserId: 2,
        phone: '021-88886666',
        email: 'rd@example.com',
        status: 0,
        createTime: Date.parse('2026-01-02T00:00:00+08:00'),
        children: [
          {
            id: 102,
            name: '前端组',
            parentId: 101,
            sort: 1,
            leaderUserId: 3,
            status: 0,
            createTime: Date.parse('2026-01-03T00:00:00+08:00'),
          },
        ],
      },
      {
        id: 103,
        name: '产品部',
        parentId: 100,
        sort: 2,
        status: 0,
        createTime: Date.parse('2026-01-04T00:00:00+08:00'),
      },
      {
        id: 104,
        name: '运营部',
        parentId: 100,
        sort: 3,
        status: 1,
        createTime: Date.parse('2026-01-05T00:00:00+08:00'),
      },
    ],
  },
];

const POSTS: PostRow[] = [
  { id: 1, name: '前端工程师', code: 'frontend_engineer', sort: 1, status: 0, remark: '负责前端页面开发', createTime: Date.parse('2026-01-01T00:00:00+08:00') },
  { id: 2, name: '后端工程师', code: 'backend_engineer', sort: 2, status: 0, remark: '负责后端接口开发', createTime: Date.parse('2026-01-02T00:00:00+08:00') },
  { id: 3, name: '产品经理', code: 'product_manager', sort: 3, status: 0, createTime: Date.parse('2026-01-03T00:00:00+08:00') },
  { id: 4, name: '测试工程师', code: 'qa_engineer', sort: 4, status: 1, createTime: Date.parse('2026-01-04T00:00:00+08:00') },
];

const SIMPLE_USERS = [
  { id: 1, nickname: '管理员' },
  { id: 2, nickname: '张三' },
  { id: 3, nickname: '李四' },
];

function flattenTree<T extends { id: number; children?: T[] }>(nodes: T[]): T[] {
  return nodes.flatMap((node) => [node, ...(node.children?.length ? flattenTree(node.children) : [])]);
}

/** 树形数据按查询条件过滤；真实后端返回的是扁平列表，这里同样摊平后再返回。 */
function filterTree<T extends { id: number; name: string; status?: number; children?: T[] }>(
  nodes: T[],
  params: URLSearchParams,
): T[] {
  const name = (params.get('name') ?? '').trim();
  const status = params.get('status');
  const flat = flattenTree(nodes);
  if (!name && (status == null || status === '')) return flat;
  return flat.filter(
    (item) =>
      (!name || item.name.includes(name)) &&
      (status == null || status === '' || item.status === Number(status)),
  );
}

const ok = (data: unknown) => of(new HttpResponse({ status: 200, body: { code: 0, data } })).pipe(delay(260));
const fail = (code: number, msg: string) =>
  of(new HttpResponse({ status: 200, body: { code, data: null, msg } })).pipe(delay(260));

/**
 * 浏览器端 Mock 后端，用来在不启动 Java 服务的情况下验证前端契约。
 * 真正联调时删除这个拦截器即可，业务代码无需改动。
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!mockEnabled()) return next(req);

  const url = new URL(req.url, location.origin);
  const path = url.pathname;

  if (!path.startsWith('/admin-api/')) return next(req);

  if (path === '/admin-api/system/tenant/get-id-by-name') {
    return ok(1);
  }

  if (path === '/admin-api/system/auth/login' && req.method === 'POST') {
    const body = req.body as { username?: string; password?: string };
    if (body.username === 'admin' && body.password === 'admin123') {
      return ok({
        accessToken: MOCK_ACCESS_TOKEN,
        refreshToken: MOCK_REFRESH_TOKEN,
        expiresTime: Date.now() + 30 * 60 * 1000,
      });
    }
    return fail(1002000000, '账号或密码不正确');
  }

  if (path === '/admin-api/system/auth/logout') {
    return ok(true);
  }

  if (path === '/admin-api/system/auth/get-permission-info') {
    if (req.headers.get('Authorization') !== `Bearer ${MOCK_ACCESS_TOKEN}`) {
      return fail(401, '未登录');
    }
    return ok({
      user: { id: 1, nickname: '管理员', avatar: '', deptId: 100 },
      roles: ['super_admin'],
      permissions: ['*:*:*'],
      menus: MENUS,
    });
  }

  if (path === '/admin-api/system/user/page') {
    const pageNo = Number(url.searchParams.get('pageNo') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10);
    const username = (url.searchParams.get('username') ?? '').trim();
    const filtered = username
      ? USERS.filter((item) => item.username.includes(username))
      : USERS;
    const start = (pageNo - 1) * pageSize;
    return ok({
      list: filtered.slice(start, start + pageSize),
      total: filtered.length,
    });
  }

  if (path === '/admin-api/system/role/page') {
    return ok({ list: ROLES, total: ROLES.length });
  }

  if (path === '/admin-api/system/role/simple-list') {
    return ok(ROLES.map(({ id, name }) => ({ id, name })));
  }

  if (path === '/admin-api/system/menu/list') {
    return ok(filterTree(MENU_TREE, url.searchParams));
  }

  if (path === '/admin-api/system/menu/get') {
    const id = Number(url.searchParams.get('id'));
    return ok(flattenTree(MENU_TREE).find((item) => item.id === id) ?? null);
  }

  if (
    path === '/admin-api/system/menu/create' ||
    path === '/admin-api/system/menu/update' ||
    path === '/admin-api/system/menu/delete'
  ) {
    return ok(true);
  }

  if (path === '/admin-api/system/dept/list') {
    return ok(filterTree(DEPT_TREE, url.searchParams));
  }

  if (path === '/admin-api/system/dept/get') {
    const id = Number(url.searchParams.get('id'));
    return ok(flattenTree(DEPT_TREE).find((item) => item.id === id) ?? null);
  }

  if (path === '/admin-api/system/dept/simple-list') {
    return ok(flattenTree(DEPT_TREE).map(({ id, name }) => ({ id, name })));
  }

  if (
    path === '/admin-api/system/dept/create' ||
    path === '/admin-api/system/dept/update' ||
    path === '/admin-api/system/dept/delete'
  ) {
    return ok(true);
  }

  if (path === '/admin-api/system/post/page') {
    const pageNo = Number(url.searchParams.get('pageNo') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10);
    const name = (url.searchParams.get('name') ?? '').trim();
    const code = (url.searchParams.get('code') ?? '').trim();
    const status = url.searchParams.get('status');
    const filtered = POSTS.filter(
      (item) =>
        (!name || item.name.includes(name)) &&
        (!code || item.code.includes(code)) &&
        (status == null || status === '' || item.status === Number(status)),
    );
    const start = (pageNo - 1) * pageSize;
    return ok({ list: filtered.slice(start, start + pageSize), total: filtered.length });
  }

  if (path === '/admin-api/system/post/get') {
    const id = Number(url.searchParams.get('id'));
    return ok(POSTS.find((item) => item.id === id) ?? null);
  }

  if (path === '/admin-api/system/post/simple-list') {
    return ok(POSTS.map(({ id, name }) => ({ id, name })));
  }

  if (
    path === '/admin-api/system/post/create' ||
    path === '/admin-api/system/post/update' ||
    path === '/admin-api/system/post/delete'
  ) {
    return ok(true);
  }

  if (path === '/admin-api/system/user/simple-list') {
    return ok(SIMPLE_USERS);
  }

  return throwError(
    () =>
      new HttpErrorResponse({
        status: 404,
        statusText: 'Not Found',
        error: { code: 404, msg: `Mock 未实现的接口：${path}` },
      }),
  );
};
