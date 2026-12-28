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

/** 邮件发送状态，对应芋道 MailSendStatusEnum */
export enum MailSendStatusEnum {
  INIT = 0,
  SUCCESS = 10,
  FAILURE = 20,
  IGNORE = 30,
}

/** 短信发送状态，对应芋道 SmsSendStatusEnum */
export enum SmsSendStatusEnum {
  INIT = 0,
  SUCCESS = 10,
  FAILURE = 20,
  IGNORE = 30,
}

/** 短信接收状态，对应芋道 SmsReceiveStatusEnum */
export enum SmsReceiveStatusEnum {
  INIT = 0,
  SUCCESS = 10,
  FAILURE = 20,
}

/** 社交平台类型，对应芋道 SocialTypeEnum */
export enum SocialTypeEnum {
  GITEE = 10,
  DINGTALK = 20,
  WECHAT_ENTERPRISE = 30,
  WECHAT_MP = 31,
  WECHAT_OPEN = 32,
  WECHAT_MINI_PROGRAM = 34,
  ALIPAY_MINI_PROGRAM = 40,
  QQ = 50,
  WEIBO = 60,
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
