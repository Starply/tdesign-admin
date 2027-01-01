import { Injectable } from '@nestjs/common';
import { Prisma, type system_dept } from '@prisma/client';

import { RequestContext } from '../../../common/context/request-context';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { isDeptInDataPermission } from '../../../framework/prisma/data-permission';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import type { DeptSaveReqDto } from './dept.dto';

const DEPT_PARENT_ID_ROOT = 0n;
const DEPT_CHILDREN_CACHE_PATTERN = 'dept_children_ids*';

/**
 * 部门 Service，对应芋道 DeptServiceImpl。
 */
@Injectable()
export class DeptService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** 创建部门 */
  async createDept(reqVO: DeptSaveReqDto): Promise<bigint> {
    const parentId =
      reqVO.parentId !== undefined && reqVO.parentId !== null
        ? BigInt(reqVO.parentId)
        : DEPT_PARENT_ID_ROOT;
    // 校验父部门的数据权限（先于存在性校验，避免越权操作被误报为「部门不存在」）
    this.validateDeptDataPermission(parentId);
    // 校验父部门的有效性
    await this.validateParentDept(null, parentId);
    // 校验部门名的唯一性
    await this.validateDeptNameUnique(null, parentId, reqVO.name);

    const created = await this.prisma.client.system_dept.create({
      data: {
        name: reqVO.name,
        parent_id: parentId,
        sort: reqVO.sort,
        leader_user_id:
          reqVO.leaderUserId !== undefined && reqVO.leaderUserId !== null
            ? BigInt(reqVO.leaderUserId)
            : null,
        phone: reqVO.phone ?? null,
        email: reqVO.email ?? null,
        status: reqVO.status,
      },
    });
    await this.evictDeptCache();
    return created.id;
  }

  /** 修改部门 */
  async updateDept(reqVO: DeptSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    // 校验自己存在
    await this.validateDeptExistsOrThrow(id);
    // 校验部门的数据权限
    this.validateDeptDataPermission(id!);
    const parentId =
      reqVO.parentId !== undefined && reqVO.parentId !== null
        ? BigInt(reqVO.parentId)
        : DEPT_PARENT_ID_ROOT;
    // 校验父部门的有效性
    await this.validateParentDept(id, parentId);
    // 校验部门名的唯一性
    await this.validateDeptNameUnique(id, parentId, reqVO.name);

    const data: Prisma.system_deptUpdateManyMutationInput = {
      name: reqVO.name,
      parent_id: parentId,
      sort: reqVO.sort,
      status: reqVO.status,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.leaderUserId !== undefined && reqVO.leaderUserId !== null) {
      data.leader_user_id = BigInt(reqVO.leaderUserId);
    }
    if (reqVO.phone !== undefined && reqVO.phone !== null) {
      data.phone = reqVO.phone;
    }
    if (reqVO.email !== undefined && reqVO.email !== null) {
      data.email = reqVO.email;
    }
    await this.prisma.client.system_dept.updateMany({ where: { id: id! }, data });
    await this.evictDeptCache();
  }

  /** 删除部门 */
  async deleteDept(id: bigint): Promise<void> {
    await this.validateDeptExistsOrThrow(id);
    // 校验部门的数据权限
    this.validateDeptDataPermission(id);
    // 校验是否有子部门
    const childrenCount = await this.prisma.client.system_dept.count({
      where: { parent_id: id },
    });
    if (childrenCount > 0) {
      throw exception(SystemErrorCodeConstants.DEPT_EXITS_CHILDREN);
    }
    await this.prisma.client.system_dept.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictDeptCache();
  }

  /** 批量删除部门 */
  async deleteDeptList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    // 校验部门的数据权限
    for (const id of ids) {
      this.validateDeptDataPermission(id);
    }
    // 说明：芋道的数据权限写入校验已在此处按部门数据范围拦截，其余逻辑与 Java 端一致
    const childrenCount = await this.prisma.client.system_dept.count({
      where: { parent_id: { in: ids } },
    });
    if (childrenCount > 0) {
      throw exception(SystemErrorCodeConstants.DEPT_EXITS_CHILDREN);
    }
    await this.prisma.client.system_dept.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictDeptCache();
  }

  /** 获得部门 */
  async getDept(id: bigint) {
    return this.prisma.client.system_dept.findFirst({ where: { id } });
  }

  /** 按编号集合获得部门列表 */
  async getDeptListByIds(ids: bigint[]): Promise<system_dept[]> {
    if (ids.length === 0) {
      return [];
    }
    return this.prisma.client.system_dept.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
    });
  }

  /** 获得部门 Map，key 为部门编号字符串 */
  async getDeptMap(ids: Array<bigint | null | undefined>): Promise<Map<string, system_dept>> {
    const uniqueIds = [
      ...new Set(
        ids.filter((id): id is bigint => id !== null && id !== undefined).map((id) => id.toString()),
      ),
    ].map((id) => BigInt(id));
    const list = await this.getDeptListByIds(uniqueIds);
    return new Map(list.map((dept) => [dept.id.toString(), dept]));
  }

  /** 获得部门列表：按名称模糊、状态筛选，并按 sort 升序 */
  async getDeptList(reqVO: { name?: string; status?: number }): Promise<system_dept[]> {
    const list = await this.prisma.client.system_dept.findMany({
      where: {
        ...(reqVO.name ? { name: { contains: reqVO.name } } : {}),
        ...(reqVO.status !== undefined && reqVO.status !== null ? { status: reqVO.status } : {}),
      },
      orderBy: { id: 'asc' },
    });
    return [...list].sort((a, b) => a.sort - b.sort);
  }

  /** 获得指定部门的所有子孙部门，不含自身 */
  async getChildDeptList(ids: bigint[]): Promise<system_dept[]> {
    const children: system_dept[] = [];
    const visited = new Set<string>(ids.map((id) => id.toString()));
    let parentIds = ids;
    for (let depth = 0; depth < 32767 && parentIds.length > 0; depth++) {
      const depts = await this.prisma.client.system_dept.findMany({
        where: { parent_id: { in: parentIds } },
        orderBy: { id: 'asc' },
      });
      if (depts.length === 0) {
        break;
      }
      const nextParentIds: bigint[] = [];
      for (const dept of depts) {
        const key = dept.id.toString();
        if (visited.has(key)) {
          continue;
        }
        visited.add(key);
        children.push(dept);
        nextParentIds.push(dept.id);
      }
      parentIds = nextParentIds;
    }
    return children;
  }

  /** 校验部门们是否存在且处于开启状态 */
  async validateDeptList(ids: Array<bigint | null | undefined>): Promise<void> {
    const validIds = ids.filter((id): id is bigint => id !== null && id !== undefined);
    if (validIds.length === 0) {
      return;
    }
    const deptMap = await this.getDeptMap(validIds);
    for (const id of validIds) {
      const dept = deptMap.get(id.toString());
      if (!dept) {
        throw exception(SystemErrorCodeConstants.DEPT_NOT_FOUND);
      }
      if (dept.status !== CommonStatusEnum.ENABLE) {
        throw exception(SystemErrorCodeConstants.DEPT_NOT_ENABLE, dept.name);
      }
    }
  }

  private async validateDeptExistsOrThrow(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.DEPT_NOT_FOUND);
    }
    // 存在性校验在忽略数据权限的上下文中执行，越权由 validateDeptDataPermission 单独拦截
    const dept = await RequestContext.runWithoutDataPermission(() => this.getDept(id));
    if (!dept) {
      throw exception(SystemErrorCodeConstants.DEPT_NOT_FOUND);
    }
  }

  /**
   * 校验部门是否在当前登录用户的数据权限范围内，对应芋道 DeptServiceImpl#validateDeptDataPermission。
   * 未登录、拥有全部数据权限或非部门表场景下直接放行。
   */
  private validateDeptDataPermission(deptId: bigint): void {
    if (deptId === DEPT_PARENT_ID_ROOT) {
      return;
    }
    if (!isDeptInDataPermission(deptId)) {
      throw exception(SystemErrorCodeConstants.DEPT_NOT_IN_SCOPE, deptId.toString());
    }
  }

  private async validateParentDept(id: bigint | null, parentId: bigint): Promise<void> {
    if (parentId === DEPT_PARENT_ID_ROOT) {
      return;
    }
    // 1. 不能设置自己为父部门
    if (id !== null && id === parentId) {
      throw exception(SystemErrorCodeConstants.DEPT_PARENT_ERROR);
    }
    // 2. 父部门不存在
    let parentDept = await this.getDept(parentId);
    if (!parentDept) {
      throw exception(SystemErrorCodeConstants.DEPT_PARENT_NOT_EXITS);
    }
    // 3. 递归校验父部门，如果父部门是自己的子部门，则报错，避免形成环路
    if (id === null) {
      // id 为空，说明新增，不需要考虑环路
      return;
    }
    for (let i = 0; i < 32767; i++) {
      const nextParentId = parentDept.parent_id;
      if (nextParentId === id) {
        throw exception(SystemErrorCodeConstants.DEPT_PARENT_IS_CHILD);
      }
      if (nextParentId === DEPT_PARENT_ID_ROOT) {
        break;
      }
      parentDept = await this.getDept(nextParentId);
      if (!parentDept) {
        break;
      }
    }
  }

  private async validateDeptNameUnique(
    id: bigint | null,
    parentId: bigint,
    name: string,
  ): Promise<void> {
    const dept = await this.prisma.client.system_dept.findFirst({
      where: { parent_id: parentId, name },
    });
    if (!dept) {
      return;
    }
    if (id === null || dept.id !== id) {
      throw exception(SystemErrorCodeConstants.DEPT_NAME_DUPLICATE);
    }
  }

  private async evictDeptCache(): Promise<void> {
    await this.redis.deleteByPattern(DEPT_CHILDREN_CACHE_PATTERN);
  }
}
