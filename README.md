# tdesign-admin

基于芋道精简版（`system` + `infra`）复写的管理后台。

目标技术栈：

- 前端：Angular 22 + `tdesign-ng`（`@tdesign-ng/components`）
- 后端：NestJS（后续排期）
- 工程：pnpm monorepo，不抽 shared 包，前后端可各自复制出去独立运行

## 当前状态

前端已按系统管理核心模块优先落地，并接通本机 `48080` 的真实 Java 后端：

- 登录、租户解析、`get-permission-info`、后端菜单动态路由；
- 侧边栏按后端菜单全量渲染（任意层级），未迁移页面进入「页面待迁移」占位页；
- 用户管理：查询、分页、新增、编辑、删除、状态切换；
- 角色管理：查询、分页、新增、编辑、删除、状态切换；
- 菜单管理：目录 / 菜单 / 按钮三类节点的树形展示、新增下级、编辑、删除；
- 部门管理：部门树查询、新增下级、编辑、删除、状态切换、负责人关联；
- 岗位管理：查询、分页、新增、编辑、删除、状态切换；
- 字典管理：字典类型的分页增删改查，以及按字典类型进入字典数据的维护；
- 通知公告：查询、分页、新增、编辑、删除、发布；
- 租户管理：查询、分页、新增、编辑、删除、状态切换；
- 租户套餐：查询、分页、新增、编辑、删除、状态切换，菜单权限用 `t-tree` 勾选并自动补齐上级目录；
- 审计日志：操作日志、登录日志的查询、分页与详情；
- 消息中心：短信渠道/模板/日志、邮箱账号/模版/记录、站内信模板/消息记录（渠道与模版支持增删改，日志类只读带详情）；
- OAuth 2.0：应用管理的增删改（授权类型多选、回调地址、授权范围）、令牌管理的查询与详情；
- 工作台固定路由（后端菜单没有 dashboard 节点时也不会 404）。

> `tdesign-ng` 目前是社区 0.x 预发布组件库（非 TDesign 官方 Angular 版本），生产使用需锁定精确版本并做内部 UI 封装。

## 快速开始

环境要求：Node.js >= 22.12、pnpm >= 10。

```bash
pnpm install
pnpm dev        # 启动 Angular 开发服务器 http://127.0.0.1:4200
pnpm build      # 生产构建
```

联调方式：

- `apps/admin-web/proxy.conf.json` 把 `/admin-api` 代理到 `http://127.0.0.1:48080`；
- 登录前自动用租户名换取 `tenant-id`，与旧前端行为一致；
- 默认账号：`admin / admin123`，租户名 `芋道源码`；
- 没有后端时，访问 `http://127.0.0.1:4200/login?mock=1` 使用内置 Mock，`?mock=0` 关闭。

## 目录

```text
tdesign-admin/
├─ apps/
│  └─ admin-web/     # Angular 前端（本轮）
├─ docs/             # 现状、可行性、迁移方案、验证记录
├─ pnpm-workspace.yaml
└─ package.json
```

后续新增 `apps/admin-api`（NestJS），与 `admin-web` 平级，各自独立安装与启动。

## 文档

- [01 现状盘点](./docs/01-现状盘点.md)
- [02 前端复写可行性（Angular + tdesign-ng）](./docs/02-前端复写可行性.md)
- [03 迁移方案与排期](./docs/03-迁移方案.md)
- [04 PoC 验证记录](./docs/04-PoC验证记录.md)
- [05 接口清单](./docs/05-接口清单.md)

## 已识别的主要风险

1. `tdesign-ng` 为 0.x 社区预发布，minor 版本可能有破坏性变更。
2. 原项目重度依赖的 `form-create` 在 Angular 无等价方案，需要自研 SchemaForm。
3. `tdesign-ng` 的 `TMenuItem` 在 Angular 22 下点击会打印 `event.stopPropagation is not a function`（菜单功能不受影响，等待上游修复）。
4. 动态路由的组件映射需要显式注册表，可由脚本生成。

详见 [02 前端复写可行性](./docs/02-前端复写可行性.md) 与 [04 PoC 验证记录](./docs/04-PoC验证记录.md)。
