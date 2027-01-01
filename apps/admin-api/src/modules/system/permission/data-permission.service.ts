import { Injectable } from '@nestjs/common';
import type { system_role } from '@prisma/client';

import {
  EMPTY_DEPT_DATA_PERMISSION,
  type DeptDataPermission,
} from '../../../common/context/data-permission';
import { RequestContext } from '../../../common/context/request-context';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { DeptService } from '../dept/dept.service';
import { DataScopeEnum } from '../enums/system.enums';
import { PermissionService } from './permission.service';
import { RoleService } from '../role/role.service';

/**
 * 数据权限 Service，对应芋道 `DeptDataPermissionRuleHandler`：
 * 按登录用户拥有角色的 `data_scope` 汇总出部门数据权限，交给 Prisma 代理拼接查询条件。
 */
@Injectable()
export class DataPermissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionService: PermissionService,
    private readonly roleService: RoleService,
    private readonly deptService: DeptService,
  ) {}

  /**
   * 获得指定用户的部门数据权限。
   * 解析过程本身需要读取部门与角色数据，因此整体在「忽略数据权限」的上下文中执行，避免自我过滤。
   */
  async getDeptDataPermission(userId: bigint): Promise<DeptDataPermission> {
    return RequestContext.runWithoutDataPermission(async () => {
      const roles = await this.permissionService.getEnableUserRoleListByUserId(userId);
      if (roles.length === 0) {
        return { ...EMPTY_DEPT_DATA_PERMISSION };
      }
      const roleIds = roles.map((role) => role.id);
      if (await this.roleService.hasAnySuperAdmin(roleIds)) {
        return { all: true, deptIds: [], self: false };
      }
      // 角色自带的部门数据范围：本部门 / 本部门及以下 / 指定部门
      const needUserDept = roles.some(
        (role) =>
          role.data_scope === DataScopeEnum.DEPT_ONLY ||
          role.data_scope === DataScopeEnum.DEPT_AND_CHILD,
      );
      const userDeptId = needUserDept ? await this.getUserDeptId(userId) : null;
      const childDeptIds =
        userDeptId !== null && roles.some((role) => role.data_scope === DataScopeEnum.DEPT_AND_CHILD)
          ? (await this.deptService.getChildDeptList([userDeptId])).map((dept) => dept.id)
          : [];

      const deptIds = new Set<string>();
      let self = false;
      for (const role of roles) {
        const roleDeptIds = this.resolveRoleDeptIds(role, userDeptId, childDeptIds);
        for (const deptId of roleDeptIds) {
          deptIds.add(deptId.toString());
        }
        if (role.data_scope === DataScopeEnum.SELF) {
          self = true;
        }
      }
      return {
        all: false,
        deptIds: [...deptIds].map((id) => BigInt(id)),
        self,
      };
    });
  }

  private resolveRoleDeptIds(
    role: system_role,
    userDeptId: bigint | null,
    childDeptIds: bigint[],
  ): bigint[] {
    switch (role.data_scope) {
      case DataScopeEnum.DEPT_ONLY:
        return userDeptId === null ? [] : [userDeptId];
      case DataScopeEnum.DEPT_AND_CHILD:
        return userDeptId === null ? childDeptIds : [userDeptId, ...childDeptIds];
      case DataScopeEnum.DEPT_CUSTOM:
        return this.parseDeptIds(role.data_scope_dept_ids);
      default:
        return [];
    }
  }

  /** 解析角色配置的指定部门编号，格式与 Java 端一致：`[1,2,3]` */
  private parseDeptIds(value: string | null | undefined): bigint[] {
    if (!value) {
      return [];
    }
    const text = value.trim();
    if (!text) {
      return [];
    }
    const matched = text.match(/^\[(.*)\]$/);
    const body = matched ? matched[1] : text;
    return body
      .split(',')
      .map((item) => item.trim().replace(/^["']|["']$/g, ''))
      .filter((item) => /^\d+$/.test(item))
      .map((item) => BigInt(item));
  }

  private async getUserDeptId(userId: bigint): Promise<bigint | null> {
    const user = await this.prisma.client.system_users.findFirst({
      where: { id: userId },
      select: { dept_id: true },
    });
    return user?.dept_id ?? null;
  }
}
