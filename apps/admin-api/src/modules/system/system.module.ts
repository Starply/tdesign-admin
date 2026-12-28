import { Module } from '@nestjs/common';

import { TenantValidator } from '../../framework/tenant/tenant-validator';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { DeptController } from './dept/dept.controller';
import { DeptService } from './dept/dept.service';
import { PostController } from './dept/post.controller';
import { PostService } from './dept/post.service';
import { DictService } from './dict/dict.service';
import { LoginLogService } from './logger/login-log.service';
import { MenuController } from './menu/menu.controller';
import { MenuService } from './menu/menu.service';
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
  ],
})
export class SystemModule {}
