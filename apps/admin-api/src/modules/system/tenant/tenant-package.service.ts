import { Injectable } from '@nestjs/common';
import { Prisma, type system_tenant_package } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import {
  parseDateTimeRange,
  parseJsonBigIntArray,
  stringifyLongIds,
  toBigIntIds,
} from '../utils/system.util';
import type { TenantPackagePageReqDto, TenantPackageSaveReqDto } from './tenant-package.dto';
import { TenantService } from './tenant.service';

/**
 * 租户套餐 Service，对应芋道 TenantPackageServiceImpl。
 */
@Injectable()
export class TenantPackageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantService: TenantService,
  ) {}

  /** 获得租户套餐 */
  async getTenantPackage(id: bigint): Promise<system_tenant_package | null> {
    return this.prisma.client.system_tenant_package.findFirst({ where: { id } });
  }

  /** 获得租户套餐分页 */
  async getTenantPackagePage(
    reqVO: TenantPackagePageReqDto,
  ): Promise<PageResult<system_tenant_package>> {
    const where = this.buildTenantPackageWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_tenant_package.count({ where }),
      this.prisma.client.system_tenant_package.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按状态获得租户套餐列表 */
  async getTenantPackageListByStatus(status: number): Promise<system_tenant_package[]> {
    return this.prisma.client.system_tenant_package.findMany({
      where: { status },
      orderBy: { id: 'asc' },
    });
  }

  /** 创建租户套餐 */
  async createTenantPackage(reqVO: TenantPackageSaveReqDto): Promise<bigint> {
    await this.validateTenantPackageNameUnique(null, reqVO.name);
    const created = await this.prisma.client.system_tenant_package.create({
      data: {
        name: reqVO.name,
        status: reqVO.status,
        remark: reqVO.remark ?? '',
        menu_ids: stringifyLongIds(toBigIntIds(reqVO.menuIds)),
      },
    });
    return created.id;
  }

  /** 修改租户套餐 */
  async updateTenantPackage(reqVO: TenantPackageSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    const tenantPackage = await this.validateTenantPackageExists(id);
    await this.validateTenantPackageNameUnique(tenantPackage.id, reqVO.name);

    const oldMenuIds = parseJsonBigIntArray(tenantPackage.menu_ids);
    const newMenuIds = toBigIntIds(reqVO.menuIds);
    const data: Prisma.system_tenant_packageUpdateManyMutationInput = {
      name: reqVO.name,
      status: reqVO.status,
      menu_ids: stringifyLongIds(newMenuIds),
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_tenant_package.updateMany({
      where: { id: tenantPackage.id },
      data,
    });

    // 如果菜单发生变化，则修改每个租户的角色菜单
    if (!this.isSameIdSet(oldMenuIds, newMenuIds)) {
      const tenants = await this.tenantService.getTenantListByPackageId(tenantPackage.id);
      for (const tenant of tenants) {
        await this.tenantService.updateTenantRoleMenu(tenant.id, newMenuIds);
      }
    }
  }

  /** 删除租户套餐 */
  async deleteTenantPackage(id: bigint): Promise<void> {
    await this.validateTenantPackageExists(id);
    await this.validateTenantUsed(id);
    await this.prisma.client.system_tenant_package.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除租户套餐 */
  async deleteTenantPackageList(ids: bigint[]): Promise<void> {
    for (const id of ids) {
      await this.validateTenantUsed(id);
    }
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_tenant_package.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  private async validateTenantPackageExists(
    id: bigint | null,
  ): Promise<system_tenant_package> {
    const tenantPackage =
      id === null
        ? null
        : await this.prisma.client.system_tenant_package.findFirst({ where: { id } });
    if (!tenantPackage) {
      throw exception(SystemErrorCodeConstants.TENANT_PACKAGE_NOT_EXISTS);
    }
    return tenantPackage;
  }

  private async validateTenantUsed(id: bigint): Promise<void> {
    const count = await this.tenantService.getTenantCountByPackageId(id);
    if (count > 0) {
      throw exception(SystemErrorCodeConstants.TENANT_PACKAGE_USED);
    }
  }

  private async validateTenantPackageNameUnique(
    id: bigint | null,
    name: string,
  ): Promise<void> {
    if (!name || !name.trim()) {
      return;
    }
    const tenantPackage = await this.prisma.client.system_tenant_package.findFirst({
      where: { name },
    });
    if (!tenantPackage) {
      return;
    }
    if (id === null || tenantPackage.id !== id) {
      throw exception(SystemErrorCodeConstants.TENANT_PACKAGE_NAME_DUPLICATE);
    }
  }

  private buildTenantPackageWhere(
    reqVO: TenantPackagePageReqDto,
  ): Prisma.system_tenant_packageWhereInput {
    const where: Prisma.system_tenant_packageWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    if (reqVO.remark) {
      where.remark = { contains: reqVO.remark };
    }
    const range = parseDateTimeRange(reqVO.createTime);
    if (range) {
      where.create_time = { gte: range[0], lte: range[1] };
    }
    return where;
  }

  private isSameIdSet(left: bigint[], right: bigint[]): boolean {
    const leftSet = new Set(left.map((id) => id.toString()));
    const rightSet = new Set(right.map((id) => id.toString()));
    if (leftSet.size !== rightSet.size) {
      return false;
    }
    for (const id of leftSet) {
      if (!rightSet.has(id)) {
        return false;
      }
    }
    return true;
  }
}
