import type {
  system_dept,
  system_menu,
  system_post,
  system_role,
  system_users,
} from '@prisma/client';

import { parseJsonNumberArrayOrNull } from '../utils/system.util';

/** 角色信息响应，对应芋道 RoleRespVO */
export function toRoleRespVo(role: system_role) {
  return {
    id: role.id,
    name: role.name,
    code: role.code,
    sort: role.sort,
    status: role.status,
    type: role.type,
    remark: role.remark,
    dataScope: role.data_scope,
    dataScopeDeptIds: parseJsonNumberArrayOrNull(role.data_scope_dept_ids),
    createTime: role.create_time,
  };
}

/** 菜单信息响应，对应芋道 MenuRespVO */
export function toMenuRespVo(menu: system_menu) {
  return {
    id: menu.id,
    name: menu.name,
    permission: menu.permission,
    type: menu.type,
    sort: menu.sort,
    parentId: menu.parent_id,
    path: menu.path,
    icon: menu.icon,
    component: menu.component,
    componentName: menu.component_name,
    status: menu.status,
    visible: menu.visible,
    keepAlive: menu.keep_alive,
    alwaysShow: menu.always_show,
    createTime: menu.create_time,
  };
}

/** 菜单精简信息响应，对应芋道 MenuSimpleRespVO */
export function toMenuSimpleRespVo(menu: system_menu) {
  return {
    id: menu.id,
    name: menu.name,
    parentId: menu.parent_id,
    type: menu.type,
  };
}

/** 用户信息响应，对应芋道 UserRespVO */
export function toUserRespVo(user: system_users, deptMap: Map<string, system_dept>) {
  const dept = user.dept_id !== null ? deptMap.get(user.dept_id.toString()) : undefined;
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    remark: user.remark,
    deptId: user.dept_id,
    deptName: dept ? dept.name : null,
    postIds: parseJsonNumberArrayOrNull(user.post_ids),
    email: user.email,
    mobile: user.mobile,
    sex: user.sex,
    avatar: user.avatar,
    status: user.status,
    loginIp: user.login_ip,
    loginDate: user.login_date,
    createTime: user.create_time,
  };
}

/** 用户精简信息响应，对应芋道 UserSimpleRespVO */
export function toUserSimpleRespVo(user: system_users, deptMap: Map<string, system_dept>) {
  const dept = user.dept_id !== null ? deptMap.get(user.dept_id.toString()) : undefined;
  return {
    id: user.id,
    nickname: user.nickname,
    avatar: user.avatar,
    sex: user.sex,
    deptId: user.dept_id,
    deptName: dept ? dept.name : null,
  };
}

/** 部门信息响应，对应芋道 DeptRespVO */
export function toDeptRespVo(dept: system_dept) {
  return {
    id: dept.id,
    name: dept.name,
    parentId: dept.parent_id,
    sort: dept.sort,
    leaderUserId: dept.leader_user_id,
    phone: dept.phone,
    email: dept.email,
    status: dept.status,
    createTime: dept.create_time,
  };
}

/** 部门精简信息响应，对应芋道 DeptSimpleRespVO */
export function toDeptSimpleRespVo(dept: system_dept) {
  return {
    id: dept.id,
    name: dept.name,
    parentId: dept.parent_id,
  };
}

/** 岗位精简信息响应，对应芋道 PostSimpleRespVO */
export function toPostSimpleRespVo(post: system_post) {
  return {
    id: post.id,
    name: post.name,
  };
}
