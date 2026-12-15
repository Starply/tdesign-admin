# 04 PoC 验证记录

> 验证日期：2026-12-03
> 验证目录：`C:\Users\yuany\Documents\GitHub\tdesign-admin\apps\admin-web`
> 目的：在正式迁移前，用最小可运行页面验证 Angular 22 + tdesign-ng 0.2.0 的构建、渲染、动态路由、表格/表单/弹窗能力。

## 1. 环境

| 项 | 版本 |
| --- | --- |
| OS | Windows（本地开发机） |
| Node.js | v22.23.4 |
| pnpm | 12.21.0 |
| Angular CLI / build | 22.3.0 |
| TypeScript | 6.0.3 |
| @tdesign-ng/components | 0.2.0 |
| @tdesign-ng/styles | 0.2.0 |
| @tdesign-ng/icons | 0.2.0 |
| @angular/cdk | 22.3.0 |

## 2. 启动与构建

```bash
# 安装依赖（npmmirror）
pnpm install --no-frozen-lockfile

# 生产构建
pnpm build

# 本地开发
pnpm dev            # 等价于 pnpm --filter admin-web start
```

### 构建结果

```text
Initial chunk files | Names                | Raw size  | Estimated transfer size
styles-*.css        | styles               | 487.62 kB | 44.38 kB
main-*.js           | main                 | 294.82 kB | 79.61 kB
                    | Initial total        | 782.44 kB | 124.00 kB

Lazy chunks: admin-layout 36.42 kB, user-list 6.07 kB, login 2.78 kB,
dashboard 2.32 kB, role-list 1.63 kB, not-found 0.72 kB
Application bundle generation complete. [5.435 seconds]
```

构建通过，无错误；`qrcode` 的 CommonJS 告警已通过 `angular.json > allowedCommonJsDependencies` 消除。

## 3. 浏览器验证

使用浏览器实际执行「登录 → 工作台 → 用户管理 → 新增弹窗」（通过 `/login?mock=1` 启用内置 Mock）：

| 截图 | 说明 |
| --- | --- |
| ![登录页](./assets/login_page.jpg) | `/login`，TDesign 表单、账号密码校验、演示账号提示 |
| ![工作台](./assets/dashboard.jpg) | 登录成功后跳转 `/dashboard`，布局/菜单/用户信息正常 |
| ![用户管理](./assets/user_management.jpg) | `/system/user`，表格 10 行/页、共 23 条、状态标签、操作列 |
| ![新增用户](./assets/add_user_dialog.jpg) | 点击「新增用户」打开 TDesign 弹窗表单 |

验证结论：

| 检查项 | 结果 | 证据 |
| --- | --- | --- |
| `admin / admin123` 登录 | PASS | 跳转 `/dashboard`，工作台渲染 |
| 后端菜单驱动动态路由 | PASS | 登录后菜单出现，`/system/user`、`/system/role` 可访问 |
| 刷新恢复会话 | PASS | `provideAppInitializer` 重新拉取权限并重置路由 |
| 表格 + 服务端分页 | PASS | Mock 23 条；真实后端 19 条 |
| 弹窗表单 | PASS（有 1 条非阻塞控制台错误） | 用户/角色/租户新增弹窗均可打开 |
| 控制台无错误 | 部分通过 | 存在 `TMenuItem` 的 `event.stopPropagation is not a function` |

## 4. 真实后端联调结果

前端默认连接本机 `48080` 端口的 Java 后端，不启动/搭建额外后端：

- `apps/admin-web/proxy.conf.json`：`/admin-api` → `http://127.0.0.1:48080`，由 `ng serve` 代理，避免 CORS。
- 登录前先调用 `GET /admin-api/system/tenant/get-id-by-name?name=芋道源码`，把返回的租户编号写入 `tenant-id` 请求头，再调用登录接口（与旧前端一致）。
- 登录请求体：`{ username, password, tenantName: '芋道源码' }`。
- Mock 默认关闭；访问 `/login?mock=1` 可临时启用内置 Mock（写入 sessionStorage），`?mock=0` 关闭。

### 4.1 关于之前的“登录 500”

不是后端缺陷。早期用 PowerShell 直接拼 `curl` 参数时，内嵌双引号被 Shell 吞掉，后端实际收到的请求体是：

```text
{username:admin,password:admin123,...}
```

日志中的真实异常：

```text
Caused by: com.fasterxml.jackson.core.JsonParseException:
Unexpected character ('u' (code 117)): was expecting double-quote to start field name
```

改用合法 JSON 后登录正常：

```json
{"code":0,"msg":"","data":{"userId":1,"accessToken":"...","refreshToken":"...","expiresTime":1796308217528}}
```

结论：500 来自测试命令的 JSON 格式错误，前端 `HttpClient` 发出的 JSON 不受影响。

### 4.2 联调验证结果

| 检查项 | 结果 | 证据 |
| --- | --- | --- |
| 租户解析 | PASS | `get-id-by-name` 返回 `tenantId=1` |
| 登录 | PASS | `POST /system/auth/login` 返回 `code=0` 与 token |
| 权限与菜单 | PASS | `get-permission-info` 返回 27 个根菜单，`system`/`infra` 菜单正常过滤 |
| 工作台 | PASS | `/dashboard` 固定路由渲染，不再 404 |
| 用户列表 | PASS | 真实 19 条，分页/查询正常 |
| 用户 CRUD | PASS | create→update→update-status→delete 全部 `code=0`（测试数据已删除） |
| 角色列表 | PASS | 真实 11 条，分页/查询正常 |
| 角色 CRUD | PASS | create→update→delete 全部 `code=0`（测试数据已删除） |
| 租户列表 | PASS | 真实 5 条，套餐下拉 3 项 |
| 租户弹窗 | PASS | 新增/编辑弹窗、套餐/过期时间字段正常 |
| 租户写操作 | 代码完成，未执行 | 创建租户会初始化租户管理员等数据，避免污染联调库，未做创建/删除实测 |

> 验证后段，后端 `48080` 出现无响应。日志显示 Druid 连接 MySQL `172.29.254.0:3306` 超时：

```text
Caused by: java.net.ConnectException: Connection timed out: connect
url: jdbc:mysql://172.29.254.0:3306/ruoyi-pro...
```

这是后端到数据库的网络问题，不是前端代理或登录逻辑问题；恢复数据库连通后即可继续联调。上述 PASS 结果均在该故障发生前取得。

页面截图：

![角色管理](./assets/role_list.jpg)
![租户管理](./assets/tenant_page_with_dialog.jpg)

### 4.3 菜单目录节点

后端租户菜单是「目录 `/system/tenant` + 子菜单 `/system/tenant/list`」，目录本身没有组件。点击目录时 TDesign 会触发 `valueChange`，PoC 增加了“目标路由存在才导航”的判断，避免点击父级目录跳到 404；子菜单 `/system/tenant/list` 正常进入租户列表。

### 4.4 遗留现象

浏览器控制台仍可能出现：

- `TMenuItem` 的 `event.stopPropagation is not a function`（库缺陷，功能正常）；
- Vite 热更新期间 `get-permission-info` 的 `net::ERR_ABORTED`（页面重载导致，稳定运行时不复现）；
- 少量 TDesign 图标名不匹配的 warning（后端菜单图标来自旧 Element Plus 命名，PoC 已做 fallback）。

## 5. 已验证能力

- Angular 22 standalone + signals + zoneless 正常。
- `t-layout / t-aside / t-header / t-content` 布局。
- `t-menu / t-submenu / t-menu-item / t-icon` 多级菜单，选中态与路由联动。
- `t-form / t-form-item / t-input` 表单校验；`t-button` 提交与 loading。
- `t-table` 列配置、`tTableCell` 自定义单元格、`t-tag` 状态、分页。
- `t-dialog` 弹窗、`t-form` 复用。
- `TMessageService` 成功/警告/错误消息。
- HTTP 拦截器：`Authorization: Bearer ...`、`tenant-id: 1`。
- 真实 Java 后端：登录、租户解析、权限菜单、用户分页、角色分页、租户分页、套餐下拉。
- 用户：新增、编辑、删除、状态切换（真实接口）。
- 角色：新增、编辑、删除、状态切换（真实接口）。
- 租户：新增/编辑/删除/状态切换代码已完成（弹窗与表单已验证）。
- 浏览器端 Mock 后端作为离线模式保留。
- 动态路由：`router.resetConfig(buildRoutes(menus))` + `VIEW_REGISTRY` 懒加载。
- 菜单路径归一化：兼容后端相对父级的 `path`（`system` + `user` → `/system/user`）；侧边栏按后端菜单全量渲染，未迁移页面落到「页面待迁移」占位页。
- 路由守卫：未登录跳转 `/login?redirect=...`。
- 生产构建与按路由 code splitting。

## 6. 发现的问题

### 6.1 `TMenuItem` 点击出现控制台错误（非阻塞）

现象：点击侧边栏菜单项时，控制台出现：

```text
TypeError: event.stopPropagation is not a function
```

来源：`tdesign-ng` 的 `TMenuItem` 内部 `handleClick(event)`。组件同时声明了 `click` output 与宿主 `(click)` 监听，在 Angular 22 下点击时宿主处理器收到的参数不是原生 `MouseEvent`。

影响：菜单仍能正常选中和跳转，属于库内部缺陷，不阻塞迁移。

应对：

- 已记录，等待上游修复；
- 升级 `tdesign-ng` 时优先回归菜单点击；
- 若长期未修复，可在内部封装中改用 `valueChange` + 自定义菜单项，或 fork 修复。

### 6.2 Angular 22 强制 TypeScript 6

首次构建报错：

```text
The Angular Compiler requires TypeScript >=6.0.0 and <6.1.0 but 5.9.3 was found instead.
```

应对：`typescript` 固定为 `~6.0.3`。迁移时需同步升级 lint/工具链对 TS 6 的支持。

### 6.3 tdesign-ng 包导出限制

`@tdesign-ng/components` 只暴露根入口，不能 deep import：

```text
Cannot find module '@tdesign-ng/components/components/table/table.types'
```

应对：所有组件与类型统一从 `@tdesign-ng/components` 根导入；图标从 `@tdesign-ng/icons` 导入。这条约束需写入前端编码规范。

### 6.4 表格泛型限制

`t-table` 的 `columns` / `pageChange` 使用 `TableRow`（宽泛类型），业务侧的 `TableColumn<UserRow>[]` 不能直接传入。PoC 改为 `TableColumn[]`，在页面内用 `UserRow` 断言数据。

应对：在 `ui/` 的 `<app-data-table>` 封装中统一处理泛型与列类型，业务页面不直接面对该限制。

### 6.5 全局样式体积

TDesign 全量 CSS 约 44 kB（gzip），首屏 gzip 合计约 124 kB。可接受；后续可按需引入组件样式。

## 7. Mock 范围与未验证项

Mock 拦截器只覆盖离线演示所需接口：

- `POST /admin-api/system/auth/login`
- `POST /admin-api/system/auth/logout`
- `GET /admin-api/system/auth/get-permission-info`
- `GET /admin-api/system/tenant/get-id-by-name`
- `GET /admin-api/system/user/page`
- `GET /admin-api/system/role/page`
- `GET /admin-api/system/role/simple-list`

真实后端已验证登录、用户/角色/租户的查询与分页，以及用户/角色的写操作。

尚未验证（需在后续迁移中补）：

- Token 无感刷新与请求队列；
- 租户切换、数据权限；
- 租户创建/删除实测（会初始化租户管理员等数据，避免污染联调库）；
- 按钮权限指令、字典服务、i18n、主题切换；
- 文件上传、富文本、表单构建器、代码生成；
- 标签页缓存、菜单搜索、锁屏等布局能力；
- 多标签页/刷新后的完整状态恢复。

## 8. 结论

PoC 达到预期：**Angular 22 + tdesign-ng 0.2.0 能支撑本项目的后台管理场景**。登录、动态菜单、工作台、用户、角色、租户均已接通真实 `48080` 后端并在浏览器验证，核心 CRUD 与构建产物体积可接受。

需要重点跟踪的是 `tdesign-ng` 0.x 的稳定性与 `TMenuItem` 的点击缺陷；建议锁版本、加内部封装层，并按 [03-迁移方案](./03-迁移方案.md) 的批次继续推进其余页面。
