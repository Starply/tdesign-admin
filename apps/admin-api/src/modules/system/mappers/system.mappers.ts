import type {
  system_dept,
  system_dict_data,
  system_dict_type,
  system_login_log,
  system_menu,
  system_notice,
  system_notify_message,
  system_notify_template,
  system_operate_log,
  system_post,
  system_role,
  system_tenant,
  system_tenant_package,
  system_users,
} from '@prisma/client';

import { parseCommaList, parseJsonNumberArrayOrNull } from '../utils/system.util';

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

/** 岗位信息响应，对应芋道 PostRespVO */
export function toPostRespVo(post: system_post) {
  return {
    id: post.id,
    name: post.name,
    code: post.code,
    sort: post.sort,
    status: post.status,
    remark: post.remark,
    createTime: post.create_time,
  };
}

/** 岗位精简信息响应，对应芋道 PostSimpleRespVO */
export function toPostSimpleRespVo(post: system_post) {
  return {
    id: post.id,
    name: post.name,
  };
}

/** 租户信息响应，对应芋道 TenantRespVO */
export function toTenantRespVo(tenant: system_tenant) {
  return {
    id: tenant.id,
    name: tenant.name,
    contactName: tenant.contact_name,
    contactMobile: tenant.contact_mobile,
    status: tenant.status,
    websites: parseCommaList(tenant.websites),
    packageId: tenant.package_id,
    expireTime: tenant.expire_time,
    accountCount: tenant.account_count,
    createTime: tenant.create_time,
  };
}

/** 租户套餐信息响应，对应芋道 TenantPackageRespVO */
export function toTenantPackageRespVo(tenantPackage: system_tenant_package) {
  return {
    id: tenantPackage.id,
    name: tenantPackage.name,
    status: tenantPackage.status,
    remark: tenantPackage.remark,
    menuIds: parseJsonNumberArrayOrNull(tenantPackage.menu_ids),
    createTime: tenantPackage.create_time,
  };
}

/** 租户套餐精简信息响应，对应芋道 TenantPackageSimpleRespVO */
export function toTenantPackageSimpleRespVo(tenantPackage: system_tenant_package) {
  return {
    id: tenantPackage.id,
    name: tenantPackage.name,
  };
}

/** 字典类型信息响应，对应芋道 DictTypeRespVO */
export function toDictTypeRespVo(dictType: system_dict_type) {
  return {
    id: dictType.id,
    name: dictType.name,
    type: dictType.type,
    status: dictType.status,
    remark: dictType.remark,
    createTime: dictType.create_time,
  };
}

/** 字典类型精简信息响应，对应芋道 DictTypeSimpleRespVO */
export function toDictTypeSimpleRespVo(dictType: system_dict_type) {
  return {
    id: dictType.id,
    name: dictType.name,
    type: dictType.type,
  };
}

/** 字典数据信息响应，对应芋道 DictDataRespVO */
export function toDictDataRespVo(dictData: system_dict_data) {
  return {
    id: dictData.id,
    sort: dictData.sort,
    label: dictData.label,
    value: dictData.value,
    dictType: dictData.dict_type,
    status: dictData.status,
    colorType: dictData.color_type,
    cssClass: dictData.css_class,
    remark: dictData.remark,
    createTime: dictData.create_time,
  };
}

/** 字典数据精简信息响应，对应芋道 DictDataSimpleRespVO */
export function toDictDataSimpleRespVo(dictData: system_dict_data) {
  return {
    dictType: dictData.dict_type,
    value: dictData.value,
    label: dictData.label,
    colorType: dictData.color_type,
    cssClass: dictData.css_class,
  };
}

/** 通知公告信息响应，对应芋道 NoticeRespVO */
export function toNoticeRespVo(notice: system_notice) {
  return {
    id: notice.id,
    title: notice.title,
    type: notice.type,
    content: notice.content,
    status: notice.status,
    createTime: notice.create_time,
  };
}

/** 登录日志响应，对应芋道 LoginLogRespVO */
export function toLoginLogRespVo(loginLog: system_login_log) {
  return {
    id: loginLog.id,
    logType: Number(loginLog.log_type),
    userId: loginLog.user_id,
    userType: loginLog.user_type,
    traceId: loginLog.trace_id,
    username: loginLog.username,
    result: loginLog.result,
    userIp: loginLog.user_ip,
    userAgent: loginLog.user_agent,
    createTime: loginLog.create_time,
  };
}

/** 操作日志响应，对应芋道 OperateLogRespVO */
export function toOperateLogRespVo(
  operateLog: system_operate_log,
  userMap: Map<string, system_users>,
) {
  const user = userMap.get(operateLog.user_id.toString());
  return {
    id: operateLog.id,
    traceId: operateLog.trace_id,
    userId: operateLog.user_id,
    userName: user ? user.nickname : null,
    userType: operateLog.user_type,
    type: operateLog.type,
    subType: operateLog.sub_type,
    bizId: operateLog.biz_id,
    action: operateLog.action,
    extra: operateLog.extra,
    requestMethod: operateLog.request_method,
    requestUrl: operateLog.request_url,
    userIp: operateLog.user_ip,
    userAgent: operateLog.user_agent,
    createTime: operateLog.create_time,
  };
}

/** 站内信模版响应，对应芋道 NotifyTemplateRespVO */
export function toNotifyTemplateRespVo(template: system_notify_template) {
  return {
    id: template.id,
    name: template.name,
    code: template.code,
    type: template.type,
    nickname: template.nickname,
    content: template.content,
    params: parseJsonStringArray(template.params),
    status: template.status,
    remark: template.remark,
    createTime: template.create_time,
  };
}

/** 站内信模版精简响应，对应芋道 NotifyTemplateSimpleRespVO */
export function toNotifyTemplateSimpleRespVo(template: system_notify_template) {
  return {
    id: template.id,
    name: template.name,
    code: template.code,
  };
}

/** 站内信消息响应，对应芋道 NotifyMessageRespVO */
export function toNotifyMessageRespVo(message: system_notify_message) {
  return {
    id: message.id,
    userId: message.user_id,
    userType: message.user_type,
    templateId: message.template_id,
    templateCode: message.template_code,
    templateNickname: message.template_nickname,
    templateContent: message.template_content,
    templateType: message.template_type,
    templateParams: parseJsonObject(message.template_params),
    readStatus: message.read_status,
    readTime: message.read_time,
    createTime: message.create_time,
  };
}

/** 解析数据库中的 JSON 字符串数组字段（如站内信模版 params），空值返回空数组 */
export function parseJsonStringArray(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map((item) => String(item));
  } catch {
    return [];
  }
}

/** 解析数据库中的 JSON 对象字段（如站内信模版参数），非法或空值返回 null */
export function parseJsonObject(value: string | null | undefined): Record<string, unknown> | null {
  if (!value) {
    return null;
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}
