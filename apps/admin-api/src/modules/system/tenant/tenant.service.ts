import { Injectable } from '@nestjs/common';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { TenantValidator } from '../../../framework/tenant/tenant-validator';
import { SystemErrorCodeConstants } from '../system-error-code.constants';

/**
 * 租户 Service，对应芋道 TenantServiceImpl。
 * 当前批次实现登录与租户解析所需能力，租户 CRUD 随 system 模块后续批次补齐。
 */
@Injectable()
export class TenantService extends TenantValidator {
  constructor(private readonly prisma: PrismaService) {
    super();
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
