import { Injectable } from '@nestjs/common';
import type { system_dept } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';

/**
 * 部门 Service，对应芋道 DeptServiceImpl。
 * 当前批次提供用户与角色页面依赖的部门查询与校验能力，部门 CRUD 随后续批次补齐。
 */
@Injectable()
export class DeptService {
  constructor(private readonly prisma: PrismaService) {}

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
}
