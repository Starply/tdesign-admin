import { Injectable, Logger } from '@nestjs/common';
import type { system_menu, system_oauth2_access_token, system_users } from '@prisma/client';

import { RequestContext } from '../../../common/context/request-context';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import type { ErrorCode } from '../../../common/exception/error-code';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { CaptchaService } from '../captcha/captcha.service';
import { LoginLogService } from '../logger/login-log.service';
import {
  LoginLogTypeEnum,
  LoginResultEnum,
  MenuTypeEnum,
  OAUTH2_CLIENT_ID_DEFAULT,
} from '../enums/system.enums';
import { MenuService } from '../menu/menu.service';
import { OAuth2TokenService } from '../oauth2/oauth2-token.service';
import { PermissionService } from '../permission/permission.service';
import { RoleService } from '../role/role.service';
import { SmsCodeService } from '../sms/sms-code.service';
import { SocialClientService } from '../social/social-client.service';
import { SocialUserService } from '../social/social-user.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { UserService } from '../user/user.service';
import { AuthQrcodeService } from './auth-qrcode.service';
import type {
  AuthLoginReqDto,
  AuthQrcodeConfirmReqDto,
  AuthQrcodePollReqDto,
  AuthRegisterReqDto,
  AuthResetPasswordReqDto,
  AuthSmsLoginReqDto,
  AuthSmsSendReqDto,
  AuthSocialLoginReqDto,
} from './dto/auth.dto';

/** 登录响应，对应芋道 AuthLoginRespVO */
export interface AuthLoginRespVo {
  userId: number;
  accessToken: string;
  refreshToken: string;
  expiresTime: number;
}

/** 登录用户信息，对应 AuthPermissionInfoRespVO.UserVO */
interface AuthUserVo {
  id: bigint;
  nickname: string;
  avatar: string | null;
  deptId: bigint | null;
  username: string;
  email: string | null;
}

/** 登录用户菜单，对应 AuthPermissionInfoRespVO.MenuVO */
interface AuthMenuVo {
  id: bigint;
  parentId: bigint;
  name: string;
  path: string | null;
  component: string | null;
  componentName: string | null;
  icon: string | null;
  visible: boolean;
  keepAlive: boolean;
  alwaysShow: boolean;
  children: AuthMenuVo[] | null;
}

/** 登录用户权限信息，对应 AuthPermissionInfoRespVO */
export interface AuthPermissionInfoRespVo {
  user: AuthUserVo;
  roles: string[];
  permissions: string[];
  menus: AuthMenuVo[];
}

/**
 * 认证 Service，对应芋道 AdminAuthServiceImpl。
 * 当前批次实现账号密码登录、登出、刷新令牌、权限信息查询；
 * 短信、扫码、社交、注册等登录方式随后续批次补齐。
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly config: AppConfigService,
    private readonly userService: UserService,
    private readonly loginLogService: LoginLogService,
    private readonly oauth2TokenService: OAuth2TokenService,
    private readonly permissionService: PermissionService,
    private readonly roleService: RoleService,
    private readonly menuService: MenuService,
    private readonly smsCodeService: SmsCodeService,
    private readonly authQrcodeService: AuthQrcodeService,
    private readonly socialUserService: SocialUserService,
    private readonly socialClientService: SocialClientService,
    private readonly captchaService: CaptchaService,
  ) {}

  /** 账号密码登录 */
  async login(req: AuthLoginReqDto): Promise<AuthLoginRespVo> {
    // 校验滑块验证码（对应 yudao.captcha.enable，默认关闭）
    if (this.config.captchaEnabled) {
      await this.validateCaptcha(
        req.captchaVerification,
        SystemErrorCodeConstants.AUTH_LOGIN_CAPTCHA_CODE_ERROR,
      );
    }

    const user = await this.authenticate(req.username, req.password);
    // 如果 socialType 非空，说明需要绑定社交用户
    if (req.socialType !== undefined && req.socialType !== null) {
      await this.socialUserService.bindSocialUser(
        user.id,
        UserTypeEnum.ADMIN,
        req.socialType,
        req.socialCode ?? '',
        req.socialState,
      );
    }
    return this.createTokenAfterLoginSuccess(user, req.username, LoginLogTypeEnum.LOGIN_USERNAME);
  }

  /** 用户注册，对应芋道 AdminAuthServiceImpl#register */
  async register(req: AuthRegisterReqDto): Promise<AuthLoginRespVo> {
    if (this.config.captchaEnabled) {
      await this.validateCaptcha(
        req.captchaVerification,
        SystemErrorCodeConstants.AUTH_REGISTER_CAPTCHA_CODE_ERROR,
      );
    }
    const user = await this.userService.registerUser(req.username, req.nickname, req.password);
    return this.createTokenAfterLoginSuccess(user, req.username, LoginLogTypeEnum.LOGIN_USERNAME);
  }

  /** 发送短信验证码，对应芋道 AdminAuthServiceImpl#sendSmsCode */
  async sendSmsCode(req: AuthSmsSendReqDto): Promise<boolean> {
    // 重置密码场景，需要校验滑块验证码（对应 yudao.captcha.enable）
    if (req.scene === 23 && this.config.captchaEnabled) {
      await this.validateCaptcha(
        req.captchaVerification,
        SystemErrorCodeConstants.AUTH_REGISTER_CAPTCHA_CODE_ERROR,
      );
    }
    if (!(await this.userService.getUserByMobile(req.mobile))) {
      throw exception(SystemErrorCodeConstants.AUTH_MOBILE_NOT_EXISTS);
    }
    const ctx = this.buildRequestInfo();
    await this.smsCodeService.sendSmsCode(req.mobile, req.scene, ctx.userIp);
    return true;
  }

  /** 短信验证码登录，对应芋道 AdminAuthServiceImpl#smsLogin */
  async smsLogin(req: AuthSmsLoginReqDto): Promise<AuthLoginRespVo> {
    const ctx = this.buildRequestInfo();
    await this.smsCodeService.useSmsCode(req.mobile, req.code, 21, ctx.userIp);
    const user = await this.userService.getUserByMobile(req.mobile);
    if (!user) {
      throw exception(SystemErrorCodeConstants.USER_NOT_EXISTS);
    }
    return this.createTokenAfterLoginSuccess(user, req.mobile, LoginLogTypeEnum.LOGIN_MOBILE);
  }

  /** 重置密码，对应芋道 AdminAuthServiceImpl#resetPassword */
  async resetPassword(req: AuthResetPasswordReqDto): Promise<boolean> {
    const user = await this.userService.getUserByMobile(req.mobile);
    if (!user) {
      throw exception(SystemErrorCodeConstants.USER_MOBILE_NOT_EXISTS);
    }
    const ctx = this.buildRequestInfo();
    await this.smsCodeService.useSmsCode(req.mobile, req.code, 23, ctx.userIp);
    await this.userService.updateUserPassword(user.id, req.password);
    return true;
  }

  /** 社交快捷登录，对应芋道 AdminAuthServiceImpl#socialLogin */
  async socialLogin(req: AuthSocialLoginReqDto): Promise<AuthLoginRespVo> {
    const socialUser = await this.socialUserService.getSocialUserByCode(
      UserTypeEnum.ADMIN,
      req.type,
      req.code,
      req.state,
    );
    if (!socialUser || socialUser.userId === null) {
      throw exception(SystemErrorCodeConstants.AUTH_THIRD_LOGIN_NOT_BIND);
    }
    const user = await this.userService.getUser(socialUser.userId);
    if (!user) {
      throw exception(SystemErrorCodeConstants.USER_NOT_EXISTS);
    }
    return this.createTokenAfterLoginSuccess(
      user,
      user.username,
      LoginLogTypeEnum.LOGIN_SOCIAL,
    );
  }

  /** 生成社交授权地址，对应芋道 AdminAuthServiceImpl#socialAuthRedirect */
  async socialAuthRedirect(type: number, redirectUri: string): Promise<string> {
    return this.socialClientService.getAuthorizeUrl(type, UserTypeEnum.ADMIN, redirectUri);
  }

  /** 创建扫码登录二维码 */
  async createQrcode() {
    return this.authQrcodeService.createAuthQrcode();
  }

  /** 确认扫码登录 */
  async confirmQrcode(req: AuthQrcodeConfirmReqDto): Promise<boolean> {
    const userId = RequestContext.getLoginUserId();
    if (userId === undefined) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    await this.authQrcodeService.confirmAuthQrcode(req.qrcodeId, userId);
    return true;
  }

  /** 扫码登录轮询，对应芋道 AdminAuthServiceImpl#qrcodeLogin */
  async qrcodeLogin(req: AuthQrcodePollReqDto) {
    const result = await this.authQrcodeService.pollAuthQrcode(req.qrcodeId, req.secret);
    if (result.status === 0 || result.userId === null) {
      return { status: 0 };
    }
    const user = await this.userService.getUser(result.userId);
    if (!user) {
      throw exception(SystemErrorCodeConstants.USER_NOT_EXISTS);
    }
    const login = await this.createTokenAfterLoginSuccess(
      user,
      user.username,
      LoginLogTypeEnum.LOGIN_QRCODE,
    );
    return { status: 1, login };
  }

  /** 校验账号与密码，失败时记录登录日志 */
  async authenticate(username: string, password: string): Promise<system_users> {
    const logType = LoginLogTypeEnum.LOGIN_USERNAME;
    const user = await this.userService.getUserByUsername(username);
    if (!user) {
      await this.createLoginLog(null, username, logType, LoginResultEnum.BAD_CREDENTIALS);
      throw exception(SystemErrorCodeConstants.AUTH_LOGIN_BAD_CREDENTIALS);
    }
    if (!(await this.userService.isPasswordMatch(password, user.password))) {
      await this.createLoginLog(user.id, username, logType, LoginResultEnum.BAD_CREDENTIALS);
      throw exception(SystemErrorCodeConstants.AUTH_LOGIN_BAD_CREDENTIALS);
    }
    await this.validateUserStatus(user, username, logType);
    return user;
  }

  /** 登出系统 */
  async logout(
    token: string,
    logType: LoginLogTypeEnum = LoginLogTypeEnum.LOGOUT_SELF,
  ): Promise<void> {
    const accessTokenDO = await this.oauth2TokenService.removeAccessToken(token);
    if (!accessTokenDO) {
      return;
    }
    await this.createLogoutLog(accessTokenDO.user_id, accessTokenDO.user_type, logType);
  }

  /** 刷新令牌 */
  async refreshToken(refreshToken: string): Promise<AuthLoginRespVo> {
    const accessTokenDO = await this.oauth2TokenService.refreshAccessToken(
      refreshToken,
      OAUTH2_CLIENT_ID_DEFAULT,
    );
    return this.convertLoginResp(accessTokenDO);
  }

  /** 获得登录用户的权限信息：用户、角色、权限标识、菜单树 */
  async getPermissionInfo(): Promise<AuthPermissionInfoRespVo | null> {
    const loginUserId = RequestContext.getLoginUserId();
    if (loginUserId === undefined) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    const user = await this.userService.getUser(loginUserId);
    if (!user) {
      return null;
    }
    const roleIds = await this.permissionService.getUserRoleIdListByUserId(loginUserId);
    if (roleIds.length === 0) {
      return {
        user: this.convertUser(user),
        roles: [],
        permissions: [],
        menus: [],
      };
    }
    // 获得角色列表，并移除禁用的角色
    const roles = (await this.roleService.getRoleList(roleIds)).filter(
      (role) => role.status === CommonStatusEnum.ENABLE,
    );
    // 获得菜单列表并过滤禁用菜单
    const menuIds = await this.permissionService.getRoleMenuListByRoleId(roles.map((role) => role.id));
    const menuList = this.menuService.filterDisableMenus(await this.menuService.getMenuList(menuIds));
    // 拼接结果返回
    return {
      user: this.convertUser(user),
      roles: [...new Set(roles.map((role) => role.code))],
      permissions: [
        ...new Set(
          menuList
            .map((menu) => menu.permission)
            .filter((permission): permission is string => permission !== null && permission !== undefined),
        ),
      ],
      menus: this.buildMenuTree(menuList),
    };
  }

  /** 校验滑块验证码，失败时按场景抛出统一业务错误，对应芋道 validateCaptcha */
  private async validateCaptcha(
    captchaVerification: string | undefined,
    errorCode: ErrorCode,
  ): Promise<void> {
    try {
      await this.captchaService.verification(captchaVerification);
    } catch (error) {
      throw exception(errorCode, error instanceof Error ? error.message : '验证码校验失败');
    }
  }

  private async createTokenAfterLoginSuccess(
    user: system_users,
    username: string,
    logType: LoginLogTypeEnum,
  ): Promise<AuthLoginRespVo> {
    // 统一校验用户状态，避免短信、社交等登录方式遗漏
    await this.validateUserStatus(user, username, logType);
    // 插入登录日志（成功时会更新最后登录时间）
    await this.createLoginLog(user.id, username, logType, LoginResultEnum.SUCCESS);
    // 创建访问令牌
    const accessTokenDO = await this.oauth2TokenService.createAccessToken(
      user.id,
      UserTypeEnum.ADMIN,
      OAUTH2_CLIENT_ID_DEFAULT,
      null,
    );
    return this.convertLoginResp(accessTokenDO);
  }

  private async validateUserStatus(
    user: system_users,
    username: string,
    logType: LoginLogTypeEnum,
  ): Promise<void> {
    if (user.status === CommonStatusEnum.DISABLE) {
      await this.createLoginLog(user.id, username, logType, LoginResultEnum.USER_DISABLED);
      throw exception(SystemErrorCodeConstants.AUTH_LOGIN_USER_DISABLED);
    }
  }

  private async createLoginLog(
    userId: bigint | null,
    username: string | null,
    logType: LoginLogTypeEnum,
    result: LoginResultEnum,
  ): Promise<void> {
    const ctx = this.buildRequestInfo();
    await this.loginLogService.createLoginLog({
      logType,
      traceId: ctx.traceId,
      userId,
      userType: UserTypeEnum.ADMIN,
      username,
      result,
      userIp: ctx.userIp,
      userAgent: ctx.userAgent,
    });
    if (userId !== null && result === LoginResultEnum.SUCCESS) {
      await this.userService.updateUserLogin(userId, ctx.userIp);
    }
  }

  private async createLogoutLog(
    userId: bigint,
    userType: number,
    logType: LoginLogTypeEnum,
  ): Promise<void> {
    const ctx = this.buildRequestInfo();
    let username: string | null = null;
    if (userType === UserTypeEnum.ADMIN) {
      const user = await this.userService.getUser(userId);
      username = user ? user.username : null;
    }
    await this.loginLogService.createLoginLog({
      logType,
      traceId: ctx.traceId,
      userId,
      userType,
      username,
      result: LoginResultEnum.SUCCESS,
      userIp: ctx.userIp,
      userAgent: ctx.userAgent,
    });
  }

  private buildRequestInfo(): { traceId: string; userIp: string; userAgent: string } {
    const ctx = RequestContext.get();
    return {
      traceId: ctx?.traceId ?? '',
      userIp: ctx?.ip ?? '',
      userAgent: ctx?.userAgent ?? '',
    };
  }

  private convertLoginResp(accessTokenDO: system_oauth2_access_token): AuthLoginRespVo {
    return {
      userId: Number(accessTokenDO.user_id),
      accessToken: accessTokenDO.access_token,
      refreshToken: accessTokenDO.refresh_token,
      expiresTime: accessTokenDO.expires_time.getTime(),
    };
  }

  private convertUser(user: system_users): AuthUserVo {
    return {
      id: user.id,
      nickname: user.nickname,
      avatar: user.avatar,
      deptId: user.dept_id,
      username: user.username,
      email: user.email,
    };
  }

  /** 将菜单列表构建成菜单树：过滤按钮、按 sort 升序、根节点 parentId = 0，对应 AuthConvert.buildMenuTree */
  private buildMenuTree(menuList: system_menu[]): AuthMenuVo[] {
    if (menuList.length === 0) {
      return [];
    }
    const sorted = menuList
      .filter((menu) => menu.type !== MenuTypeEnum.BUTTON)
      .sort((a, b) => a.sort - b.sort);
    const nodeMap = new Map<string, AuthMenuVo>();
    for (const menu of sorted) {
      nodeMap.set(menu.id.toString(), {
        id: menu.id,
        parentId: menu.parent_id,
        name: menu.name,
        path: menu.path,
        component: menu.component,
        componentName: menu.component_name,
        icon: menu.icon,
        visible: menu.visible,
        keepAlive: menu.keep_alive,
        alwaysShow: menu.always_show,
        children: null,
      });
    }
    for (const node of nodeMap.values()) {
      if (node.parentId === 0n) {
        continue;
      }
      const parentNode = nodeMap.get(node.parentId.toString());
      if (!parentNode) {
        this.logger.error(
          `[buildMenuTree] 菜单(${node.id.toString()}) 找不到父菜单(${node.parentId.toString()})`,
        );
        continue;
      }
      if (!parentNode.children) {
        parentNode.children = [];
      }
      parentNode.children.push(node);
    }
    return [...nodeMap.values()].filter((node) => node.parentId === 0n);
  }
}
