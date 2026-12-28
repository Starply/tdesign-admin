import { Module } from '@nestjs/common';

import { TenantValidator } from '../../framework/tenant/tenant-validator';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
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
import { MenuController } from './menu/menu.controller';
import { MenuService } from './menu/menu.service';
import { NoticeController } from './notice/notice.controller';
import { NoticeService } from './notice/notice.service';
import { NotifyMessageController } from './notify/notify-message.controller';
import { NotifyMessageService } from './notify/notify-message.service';
import { NotifyTemplateController } from './notify/notify-template.controller';
import { NotifyTemplateService } from './notify/notify-template.service';
import { OAuth2ClientService } from './oauth2/oauth2-client.service';
import { OAuth2TokenService } from './oauth2/oauth2-token.service';
import { PermissionController } from './permission/permission.controller';
import { PermissionGuard } from './permission/permission.guard';
import { PermissionService } from './permission/permission.service';
import { RoleController } from './role/role.controller';
import { RoleService } from './role/role.service';
import { TenantController } from './tenant/tenant.controller';
import { TenantPackageController } from './tenant/tenant-package.controller';
import { TenantPackageService } from './tenant/tenant-package.service';
import { TenantService } from './tenant/tenant.service';
import { UserController } from './user/user.controller';
import { UserService } from './user/user.service';

/** System 模块：认证、租户、用户、角色、菜单、权限、日志等后台核心业务 */
@Module({
  controllers: [
    AuthController,
    TenantController,
    TenantPackageController,
    RoleController,
    MenuController,
    PermissionController,
    UserController,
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
    LoginLogService,
    OAuth2ClientService,
    OAuth2TokenService,
    AuthService,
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
  ],
  exports: [
    TenantService,
    TenantPackageService,
    TenantValidator,
    UserService,
    RoleService,
    MenuService,
    PermissionService,
    LoginLogService,
    OAuth2ClientService,
    OAuth2TokenService,
    AuthService,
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
  ],
})
export class SystemModule {}
