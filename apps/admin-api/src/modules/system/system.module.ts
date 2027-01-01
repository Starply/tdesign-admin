import { Module } from '@nestjs/common';

import { TenantValidator } from '../../framework/tenant/tenant-validator';
import { AuthQrcodeService } from './auth/auth-qrcode.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { CaptchaController } from './captcha/captcha.controller';
import { CaptchaService } from './captcha/captcha.service';
import { AreaController } from './area/area.controller';
import { AreaService } from './area/area.service';
import { DeptController } from './dept/dept.controller';
import { DeptService } from './dept/dept.service';
import { PostController } from './dept/post.controller';
import { PostService } from './dept/post.service';
import { DictDataController } from './dict/dict-data.controller';
import { DictDataService } from './dict/dict-data.service';
import { DictTypeController } from './dict/dict-type.controller';
import { DictTypeService } from './dict/dict-type.service';
import { DictService } from './dict/dict.service';
import { LoginLogController } from './logger/login-log.controller';
import { LoginLogService } from './logger/login-log.service';
import { OperateLogController } from './logger/operate-log.controller';
import { OperateLogService } from './logger/operate-log.service';
import { MailAccountController } from './mail/mail-account.controller';
import { MailAccountService } from './mail/mail-account.service';
import { MailLogController } from './mail/mail-log.controller';
import { MailLogService } from './mail/mail-log.service';
import { MailTemplateController } from './mail/mail-template.controller';
import { MailTemplateService } from './mail/mail-template.service';
import { MenuController } from './menu/menu.controller';
import { MenuService } from './menu/menu.service';
import { NoticeController } from './notice/notice.controller';
import { NoticeService } from './notice/notice.service';
import { NotifyMessageController } from './notify/notify-message.controller';
import { NotifyMessageService } from './notify/notify-message.service';
import { NotifyTemplateController } from './notify/notify-template.controller';
import { NotifyTemplateService } from './notify/notify-template.service';
import { OAuth2ClientController } from './oauth2/oauth2-client.controller';
import { OAuth2ClientService } from './oauth2/oauth2-client.service';
import { OAuth2ApproveService } from './oauth2/oauth2-approve.service';
import { OAuth2CodeService } from './oauth2/oauth2-code.service';
import { OAuth2OpenController } from './oauth2/oauth2-open.controller';
import { OAuth2TokenController } from './oauth2/oauth2-token.controller';
import { OAuth2TokenService } from './oauth2/oauth2-token.service';
import { SmsChannelController } from './sms/sms-channel.controller';
import { SmsChannelService } from './sms/sms-channel.service';
import { SmsCodeService } from './sms/sms-code.service';
import { SmsLogController } from './sms/sms-log.controller';
import { SmsLogService } from './sms/sms-log.service';
import { SmsTemplateController } from './sms/sms-template.controller';
import { SmsTemplateService } from './sms/sms-template.service';
import { SocialClientController } from './social/social-client.controller';
import { SocialClientService } from './social/social-client.service';
import { SocialUserController } from './social/social-user.controller';
import { SocialUserService } from './social/social-user.service';
import { PermissionController } from './permission/permission.controller';
import { DataPermissionGuard } from './permission/data-permission.guard';
import { DataPermissionService } from './permission/data-permission.service';
import { PermissionGuard } from './permission/permission.guard';
import { PermissionService } from './permission/permission.service';
import { RoleController } from './role/role.controller';
import { RoleService } from './role/role.service';
import { TenantController } from './tenant/tenant.controller';
import { TenantPackageController } from './tenant/tenant-package.controller';
import { TenantPackageService } from './tenant/tenant-package.service';
import { TenantService } from './tenant/tenant.service';
import { UserProfileController } from './user/user-profile.controller';
import { UserController } from './user/user.controller';
import { UserService } from './user/user.service';

/** System 模块：认证、租户、用户、角色、菜单、权限、日志等后台核心业务 */
@Module({
  controllers: [
    AuthController,
    CaptchaController,
    TenantController,
    TenantPackageController,
    RoleController,
    MenuController,
    PermissionController,
    UserController,
    UserProfileController,
    DeptController,
    PostController,
    DictTypeController,
    DictDataController,
    NoticeController,
    AreaController,
    LoginLogController,
    OperateLogController,
    NotifyTemplateController,
    NotifyMessageController,
    OAuth2ClientController,
    OAuth2TokenController,
    OAuth2OpenController,
    SocialClientController,
    SocialUserController,
    MailAccountController,
    MailTemplateController,
    MailLogController,
    SmsChannelController,
    SmsTemplateController,
    SmsLogController,
  ],
  providers: [
    TenantService,
    TenantPackageService,
    { provide: TenantValidator, useExisting: TenantService },
    UserService,
    RoleService,
    MenuService,
    PermissionService,
    PermissionGuard,
    DataPermissionService,
    DataPermissionGuard,
    LoginLogService,
    OAuth2ClientService,
    OAuth2TokenService,
    AuthService,
    CaptchaService,
    DeptService,
    PostService,
    DictService,
    DictTypeService,
    DictDataService,
    NoticeService,
    AreaService,
    OperateLogService,
    NotifyMessageService,
    NotifyTemplateService,
    OAuth2ClientService,
    OAuth2TokenService,
    OAuth2ApproveService,
    OAuth2CodeService,
    SocialClientService,
    SocialUserService,
    MailAccountService,
    MailTemplateService,
    MailLogService,
    SmsChannelService,
    SmsTemplateService,
    SmsLogService,
    SmsCodeService,
    AuthQrcodeService,
  ],
  exports: [
    TenantService,
    TenantPackageService,
    TenantValidator,
    UserService,
    RoleService,
    MenuService,
    PermissionService,
    DataPermissionService,
    DataPermissionGuard,
    LoginLogService,
    OAuth2ClientService,
    OAuth2TokenService,
    AuthService,
    CaptchaService,
    DeptService,
    PostService,
    DictService,
    DictTypeService,
    DictDataService,
    NoticeService,
    AreaService,
    OperateLogService,
    NotifyMessageService,
    NotifyTemplateService,
    OAuth2ClientService,
    OAuth2TokenService,
    OAuth2ApproveService,
    OAuth2CodeService,
    SocialClientService,
    SocialUserService,
    MailAccountService,
    MailTemplateService,
    MailLogService,
    SmsChannelService,
    SmsTemplateService,
    SmsLogService,
    SmsCodeService,
    AuthQrcodeService,
  ],
})
export class SystemModule {}
