import { Injectable } from '@nestjs/common';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { MenuService } from '../menu/menu.service';
import { RoleService } from '../role/role.service';

/**
 * 权限 Service，对应芋道 PermissionServiceImpl。
 * 当前批次直接从数据库计算用户角色与权限，后续可补充 Redis 缓存与角色权限维护方法。
 */
@Injectable()
export class PermissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roleService: RoleService,
    private readonly menuService: MenuService,
  ) {}

  /** 判断用户是否拥有任意一个指定权限 */
  async hasAnyPermissions(userId: bigint, ...permissions: string[]): Promise<boolean> {
    if (permissions.length === 0) {
      return true;
    }
    const roles = await this.getEnableUserRoleListByUserId(userId);
    if (roles.length === 0) {
      return false;
    }
    const roleIds = roles.map((role) => role.id);
    for (const permission of permissions) {
      if (await this.hasPermissionByRoles(roleIds, permission)) {
        return true;
      }
    }
    return this.roleService.hasAnySuperAdmin(roleIds);
  }

  /** 判断用户是否拥有任意一个指定角色 */
  async hasAnyRoles(userId: bigint, ...roles: string[]): Promise<boolean> {
    if (roles.length === 0) {
      return true;
    }
    const userRoles = await this.getEnableUserRoleListByUserId(userId);
    if (userRoles.length === 0) {
      return false;
    }
    const codes = new Set(userRoles.map((role) => role.code));
    return roles.some((code) => codes.has(code));
  }

  /** 获得用户拥有的角色编号集合 */
  async getUserRoleIdListByUserId(userId: bigint): Promise<bigint[]> {
    const list = await this.prisma.client.system_user_role.findMany({
      where: { user_id: userId },
      orderBy: { id: 'asc' },
    });
    return [...new Set(list.map((item) => item.role_id.toString()))].map((id) => BigInt(id));
  }

  /** 获得用户拥有的启用状态角色列表 */
  async getEnableUserRoleListByUserId(userId: bigint) {
    const roleIds = await this.getUserRoleIdListByUserId(userId);
    const roles = await this.roleService.getRoleList(roleIds);
    return roles.filter((role) => role.status === CommonStatusEnum.ENABLE);
  }

  /** 获得角色集合拥有的菜单编号集合：超管拥有全部菜单 */
  async getRoleMenuListByRoleId(roleIds: bigint[]): Promise<bigint[]> {
    if (roleIds.length === 0) {
      return [];
    }
    if (await this.roleService.hasAnySuperAdmin(roleIds)) {
      const allMenus = await this.menuService.getAllMenuList();
      return allMenus.map((menu) => menu.id);
    }
    const list = await this.prisma.client.system_role_menu.findMany({
      where: { role_id: { in: roleIds } },
      orderBy: { id: 'asc' },
    });
    return [...new Set(list.map((item) => item.menu_id.toString()))].map((id) => BigInt(id));
  }

  private async hasPermissionByRoles(roleIds: bigint[], permission: string): Promise<boolean> {
    const menuIds = await this.menuService.getMenuIdListByPermission(permission);
    if (menuIds.length === 0) {
      return false;
    }
    const roleMenu = await this.prisma.client.system_role_menu.findFirst({
      where: { role_id: { in: roleIds }, menu_id: { in: menuIds } },
      select: { id: true },
    });
    return roleMenu !== null;
  }
}
