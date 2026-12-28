import { forwardRef, Inject, Injectable } from '@nestjs/common';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { MenuService } from '../menu/menu.service';
import { RoleService } from '../role/role.service';
import { toBigIntIds } from '../utils/system.util';

/**
 * 权限 Service，对应芋道 PermissionServiceImpl。
 * 当前批次实现权限校验、角色-菜单与用户-角色分配及关联清理；
 * 权限校验直接查询数据库，同时在变更后清理与 Java 端共用的 Spring Cache 键。
 */
@Injectable()
export class PermissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly roleService: RoleService,
    @Inject(forwardRef(() => MenuService))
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

  /** 获得角色编号集合关联的用户编号集合 */
  async getUserRoleIdListByRoleId(roleIds: bigint[]): Promise<bigint[]> {
    if (roleIds.length === 0) {
      return [];
    }
    const list = await this.prisma.client.system_user_role.findMany({
      where: { role_id: { in: roleIds } },
      orderBy: { id: 'asc' },
    });
    return [...new Set(list.map((item) => item.user_id.toString()))].map((id) => BigInt(id));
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

  /** 赋予角色菜单：对比新增与删除的菜单编号 */
  async assignRoleMenu(roleId: bigint, menuIds: bigint[]): Promise<void> {
    const dbList = await this.prisma.client.system_role_menu.findMany({
      where: { role_id: roleId },
      select: { menu_id: true },
    });
    const dbMenuIds = new Set(dbList.map((item) => item.menu_id.toString()));
    const targetIds = new Set(toBigIntIds(menuIds).map((id) => id.toString()));
    const createMenuIds = [...targetIds].filter((id) => !dbMenuIds.has(id)).map((id) => BigInt(id));
    const deleteMenuIds = [...dbMenuIds].filter((id) => !targetIds.has(id)).map((id) => BigInt(id));

    await this.prisma.client.$transaction(async (tx) => {
      if (createMenuIds.length > 0) {
        await tx.system_role_menu.createMany({
          data: createMenuIds.map((menuId) => ({ role_id: roleId, menu_id: menuId })),
        });
      }
      if (deleteMenuIds.length > 0) {
        await tx.system_role_menu.updateMany({
          where: { role_id: roleId, menu_id: { in: deleteMenuIds } },
          data: { deleted: true },
        });
      }
    });
    await this.redis.deleteByPattern('menu_role_ids*');
    await this.redis.deleteByPattern('permission_menu_ids*');
  }

  /** 赋予角色数据权限 */
  async assignRoleDataScope(
    roleId: bigint,
    dataScope: number,
    dataScopeDeptIds: Array<number | bigint>,
  ): Promise<void> {
    await this.roleService.updateRoleDataScope(roleId, dataScope, dataScopeDeptIds);
  }

  /** 赋予用户角色：对比新增与删除的角色编号 */
  async assignUserRole(userId: bigint, roleIds: bigint[]): Promise<void> {
    const dbList = await this.prisma.client.system_user_role.findMany({
      where: { user_id: userId },
      select: { role_id: true },
    });
    const dbRoleIds = new Set(dbList.map((item) => item.role_id.toString()));
    const targetIds = new Set(toBigIntIds(roleIds).map((id) => id.toString()));
    const createRoleIds = [...targetIds].filter((id) => !dbRoleIds.has(id)).map((id) => BigInt(id));
    const deleteRoleIds = [...dbRoleIds].filter((id) => !targetIds.has(id)).map((id) => BigInt(id));

    await this.prisma.client.$transaction(async (tx) => {
      if (createRoleIds.length > 0) {
        await tx.system_user_role.createMany({
          data: createRoleIds.map((roleId) => ({ user_id: userId, role_id: roleId })),
        });
      }
      if (deleteRoleIds.length > 0) {
        await tx.system_user_role.updateMany({
          where: { user_id: userId, role_id: { in: deleteRoleIds } },
          data: { deleted: true },
        });
      }
    });
    await this.redis.deleteByPattern('user_role_ids*');
  }

  /** 清理用户被删除后的用户角色关联 */
  async processUserDeleted(userId: bigint): Promise<void> {
    await this.prisma.client.system_user_role.updateMany({
      where: { user_id: userId },
      data: { deleted: true },
    });
    await this.redis.deleteByPattern('user_role_ids*');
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
