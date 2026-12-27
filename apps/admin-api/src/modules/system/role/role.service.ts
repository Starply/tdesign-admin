import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../framework/prisma/prisma.service';
import { ROLE_CODE_SUPER_ADMIN } from '../enums/system.enums';

/**
 * 角色 Service，对应芋道 RoleServiceImpl。
 * 当前批次提供认证与权限校验所需查询，角色 CRUD 随 system 模块后续批次补齐。
 */
@Injectable()
export class RoleService {
  constructor(private readonly prisma: PrismaService) {}

  /** 按编号集合获得角色列表 */
  async getRoleList(ids: bigint[]) {
    if (ids.length === 0) {
      return [];
    }
    return this.prisma.client.system_role.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
    });
  }

  /** 判断角色编号中是否包含超级管理员 */
  async hasAnySuperAdmin(ids: bigint[]): Promise<boolean> {
    if (ids.length === 0) {
      return false;
    }
    const role = await this.prisma.client.system_role.findFirst({
      where: { id: { in: ids }, code: ROLE_CODE_SUPER_ADMIN },
    });
    return role !== null;
  }
}
