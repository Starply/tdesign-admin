import { Injectable } from '@nestjs/common';
import type { system_tenant } from '@prisma/client';

import { RequestContext } from '../../../common/context/request-context';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { TenantValidator } from '../../../framework/tenant/tenant-validator';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseJsonBigIntArray } from '../utils/system.util';

/**
 * 租户 Service，对应芋道 TenantServiceImpl。
 * 当前批次实现登录、租户解析与租户菜单过滤所需能力，租户 CRUD 随后续批次补齐。
 */
@Injectable()
export class TenantService extends TenantValidator {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {
    super();
  }

  /**
   * 基于当前租户执行回调，对应芋道 TenantService.handleTenantInfo。
   * 多租户关闭时不执行回调。
   */
  async handleTenantInfo(handler: (tenant: system_tenant) => void | Promise<void>): Promise<void> {
    if (!this.config.tenantEnabled) {
      return;
    }
    const tenantId = RequestContext.getTenantId();
    if (tenantId === undefined) {
      return;
    }
    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw exception(SystemErrorCodeConstants.TENANT_NOT_EXISTS);
    }
    await handler(tenant);
  }

  /**
   * 基于当前租户的套餐获得可访问菜单编号，对应芋道 TenantService.handleTenantMenu。
   * 系统租户（packageId = 0）可访问全部菜单；多租户关闭时不执行回调。
   */
  async handleTenantMenu(handler: (menuIds: Set<string>) => void): Promise<void> {
    if (!this.config.tenantEnabled) {
      return;
    }
    const tenantId = RequestContext.getTenantId();
    if (tenantId === undefined) {
      return;
    }
    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw exception(SystemErrorCodeConstants.TENANT_NOT_EXISTS);
    }
    let menuIds: Set<string>;
    if (tenant.package_id === 0n) {
      const menus = await this.prisma.client.system_menu.findMany({ select: { id: true } });
      menuIds = new Set(menus.map((menu) => menu.id.toString()));
    } else {
      const tenantPackage = await this.prisma.client.system_tenant_package.findFirst({
        where: { id: tenant.package_id },
      });
      if (!tenantPackage) {
        throw exception(SystemErrorCodeConstants.TENANT_PACKAGE_NOT_EXISTS);
      }
      menuIds = new Set(
        parseJsonBigIntArray(tenantPackage.menu_ids).map((id) => id.toString()),
      );
    }
    handler(menuIds);
  }

  /** 使用租户名获得租户 */
  async getTenantByName(name: string) {
    return this.prisma.client.system_tenant.findFirst({ where: { name } });
  }

  /** 使用域名获得租户 */
  async getTenantByWebsite(website: string) {
    const tenants = await this.prisma.client.system_tenant.findMany({
      where: { websites: { contains: website } },
      orderBy: { id: 'asc' },
    });
    return (
      tenants.find((tenant) =>
        (tenant.websites ?? '')
          .split(',')
          .map((item) => item.trim())
          .includes(website),
      ) ?? null
    );
  }

  /** 获得租户 */
  async getTenant(id: bigint) {
    return this.prisma.client.system_tenant.findFirst({ where: { id } });
  }

  /** 校验租户是否合法：存在、开启、未过期 */
  async validTenant(tenantId: bigint): Promise<void> {
    const tenant = await this.getTenant(tenantId);
    if (!tenant) {
      throw exception(SystemErrorCodeConstants.TENANT_NOT_EXISTS);
    }
    if (tenant.status === CommonStatusEnum.DISABLE) {
      throw exception(SystemErrorCodeConstants.TENANT_DISABLE, tenant.name);
    }
    if (tenant.expire_time.getTime() <= Date.now()) {
      throw exception(SystemErrorCodeConstants.TENANT_EXPIRE, tenant.name);
    }
  }

  /** 按状态获得租户列表 */
  async getTenantListByStatus(status: number) {
    return this.prisma.client.system_tenant.findMany({
      where: { status },
      orderBy: { id: 'asc' },
    });
  }
}
