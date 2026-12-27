import { Injectable } from '@nestjs/common';
import { Prisma, type system_role } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import {
  DataScopeEnum,
  ROLE_CODE_SUPER_ADMIN,
  RoleTypeEnum,
} from '../enums/system.enums';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange, stringifyLongIds, toBigIntIds } from '../utils/system.util';
import type { RolePageReqDto, RoleSaveReqDto } from './role.dto';

/**
 * 角色 Service，对应芋道 RoleServiceImpl。
 */
@Injectable()
export class RoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** 获得角色 */
  async getRole(id: bigint): Promise<system_role | null> {
    return this.prisma.client.system_role.findFirst({ where: { id } });
  }

  /** 按编号集合获得角色列表 */
  async getRoleList(ids: bigint[]): Promise<system_role[]> {
    if (ids.length === 0) {
      return [];
    }
    return this.prisma.client.system_role.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
    });
  }

  /** 按状态集合获得角色列表 */
  async getRoleListByStatus(statuses: number[]): Promise<system_role[]> {
    if (statuses.length === 0) {
      return [];
    }
    return this.prisma.client.system_role.findMany({
      where: { status: { in: statuses } },
      orderBy: { id: 'asc' },
    });
  }

  /** 获得角色分页 */
  async getRolePage(reqVO: RolePageReqDto): Promise<PageResult<system_role>> {
    const where = this.buildRoleWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_role.count({ where }),
      this.prisma.client.system_role.findMany({
        where,
        orderBy: [{ sort: 'asc' }, { id: 'asc' }],
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部角色，用于导出 */
  async getRoleListByFilters(reqVO: RolePageReqDto): Promise<system_role[]> {
    const where = this.buildRoleWhere(reqVO);
    return this.prisma.client.system_role.findMany({
      where,
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    });
  }

  /** 创建角色 */
  async createRole(reqVO: RoleSaveReqDto, type?: number): Promise<bigint> {
    await this.validateRoleDuplicate(reqVO.name, reqVO.code, null);
    const created = await this.prisma.client.system_role.create({
      data: {
        name: reqVO.name,
        code: reqVO.code,
        sort: reqVO.sort,
        status: reqVO.status ?? CommonStatusEnum.ENABLE,
        type: type ?? RoleTypeEnum.CUSTOM,
        data_scope: DataScopeEnum.ALL,
        remark: reqVO.remark ?? null,
      },
    });
    await this.evictRoleCache();
    return created.id;
  }

  /** 修改角色 */
  async updateRole(reqVO: RoleSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateRoleForUpdate(id);
    await this.validateRoleDuplicate(reqVO.name, reqVO.code, id);
    const data: Prisma.system_roleUpdateManyMutationInput = {
      name: reqVO.name,
      code: reqVO.code,
      sort: reqVO.sort,
      status: reqVO.status,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_role.updateMany({ where: { id: id! }, data });
    await this.evictRoleCache();
  }

  /** 修改角色数据范围 */
  async updateRoleDataScope(
    id: bigint,
    dataScope: number,
    dataScopeDeptIds: Array<number | bigint>,
  ): Promise<void> {
    await this.validateRoleForUpdate(id);
    const deptIds = toBigIntIds(dataScopeDeptIds);
    await this.prisma.client.system_role.updateMany({
      where: { id },
      data: {
        data_scope: dataScope,
        data_scope_dept_ids: stringifyLongIds(deptIds),
        update_time: new Date(),
      },
    });
    await this.evictRoleCache();
  }

  /** 删除角色 */
  async deleteRole(id: bigint): Promise<void> {
    await this.validateRoleForUpdate(id);
    await this.deleteRoleListInternal([id]);
  }

  /** 批量删除角色 */
  async deleteRoleList(ids: bigint[]): Promise<void> {
    for (const id of ids) {
      await this.validateRoleForUpdate(id);
    }
    await this.deleteRoleListInternal(ids);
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

  private buildRoleWhere(reqVO: RolePageReqDto): Prisma.system_roleWhereInput {
    const createTime = parseDateTimeRange(reqVO.createTime);
    return {
      ...(reqVO.name ? { name: { contains: reqVO.name } } : {}),
      ...(reqVO.code ? { code: { contains: reqVO.code } } : {}),
      ...(reqVO.status !== undefined && reqVO.status !== null ? { status: reqVO.status } : {}),
      ...(createTime ? { create_time: { gte: createTime[0], lte: createTime[1] } } : {}),
    };
  }

  /** 校验角色是否允许更新：存在且非系统内置角色 */
  private async validateRoleForUpdate(id: bigint | null): Promise<system_role> {
    const role = id !== null ? await this.getRole(id) : null;
    if (!role) {
      throw exception(SystemErrorCodeConstants.ROLE_NOT_EXISTS);
    }
    if (role.type === RoleTypeEnum.SYSTEM) {
      throw exception(SystemErrorCodeConstants.ROLE_CAN_NOT_UPDATE_SYSTEM_TYPE_ROLE);
    }
    return role;
  }

  /** 校验角色名称与标识是否重复 */
  private async validateRoleDuplicate(
    name: string,
    code: string,
    id: bigint | null,
  ): Promise<void> {
    if (code === ROLE_CODE_SUPER_ADMIN) {
      throw exception(SystemErrorCodeConstants.ROLE_ADMIN_CODE_ERROR, code);
    }
    const nameRole = await this.prisma.client.system_role.findFirst({ where: { name } });
    if (nameRole && (id === null || nameRole.id !== id)) {
      throw exception(SystemErrorCodeConstants.ROLE_NAME_DUPLICATE, name);
    }
    if (!code || !code.trim()) {
      return;
    }
    const codeRole = await this.prisma.client.system_role.findFirst({ where: { code } });
    if (codeRole && (id === null || codeRole.id !== id)) {
      throw exception(SystemErrorCodeConstants.ROLE_CODE_DUPLICATE, code);
    }
  }

  /** 逻辑删除角色及其用户角色、角色菜单关联，并清理相关缓存 */
  private async deleteRoleListInternal(ids: bigint[]): Promise<void> {
    const uniqueIds = toBigIntIds(ids);
    if (uniqueIds.length > 0) {
      await this.prisma.client.$transaction(async (tx) => {
        await tx.system_role.updateMany({
          where: { id: { in: uniqueIds } },
          data: { deleted: true },
        });
        await tx.system_user_role.updateMany({
          where: { role_id: { in: uniqueIds } },
          data: { deleted: true },
        });
        await tx.system_role_menu.updateMany({
          where: { role_id: { in: uniqueIds } },
          data: { deleted: true },
        });
      });
    }
    await this.evictRoleCache();
    await this.redis.deleteByPattern('user_role_ids*');
    await this.redis.deleteByPattern('menu_role_ids*');
  }

  private async evictRoleCache(): Promise<void> {
    await this.redis.deleteByPattern('role::*');
  }
}
