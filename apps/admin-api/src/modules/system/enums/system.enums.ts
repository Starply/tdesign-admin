/** 登录日志类型，对应芋道 LoginLogTypeEnum */
export enum LoginLogTypeEnum {
  LOGIN_USERNAME = 100,
  LOGIN_SOCIAL = 101,
  LOGIN_MOBILE = 103,
  LOGIN_SMS = 104,
  LOGIN_QRCODE = 105,
  LOGOUT_SELF = 200,
  LOGOUT_DELETE = 202,
}

/** 登录结果，对应芋道 LoginResultEnum */
export enum LoginResultEnum {
  SUCCESS = 0,
  BAD_CREDENTIALS = 10,
  USER_DISABLED = 20,
  CAPTCHA_NOT_FOUND = 30,
  CAPTCHA_CODE_ERROR = 31,
}

/** 菜单类型，对应芋道 MenuTypeEnum */
export enum MenuTypeEnum {
  DIR = 1,
  MENU = 2,
  BUTTON = 3,
}

/** 角色类型，对应芋道 RoleTypeEnum */
export enum RoleTypeEnum {
  SYSTEM = 1,
  CUSTOM = 2,
}

/** 数据范围，对应芋道 DataScopeEnum */
export enum DataScopeEnum {
  ALL = 1,
  DEPT_CUSTOM = 2,
  DEPT_ONLY = 3,
  DEPT_AND_CHILD = 4,
  SELF = 5,
}

/** 角色标识常量，对应芋道 RoleCodeEnum */
export const ROLE_CODE_SUPER_ADMIN = 'super_admin';
export const ROLE_CODE_TENANT_ADMIN = 'tenant_admin';

/** OAuth2 默认客户端编号，对应芋道 OAuth2ClientConstants.CLIENT_ID_DEFAULT */
export const OAUTH2_CLIENT_ID_DEFAULT = 'default';
