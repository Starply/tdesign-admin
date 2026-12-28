import { forwardRef, Inject, Injectable } from '@nestjs/common';
import type { Prisma, system_tenant, system_tenant_package } from '@prisma/client';

import { RequestContext } from '../../../common/context/request-context';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { TenantValidator } from '../../../framework/tenant/tenant-validator';
import { ROLE_CODE_TENANT_ADMIN, RoleTypeEnum } from '../enums/system.enums';
import { PermissionService } from '../permission/permission.service';
import { RoleService } from '../role/role.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { UserService } from '../user/user.service';
import {
  parseDateTimeRange,
  parseDateTimeValue,
  parseJsonBigIntArray,
} from '../utils/system.util';
import type { TenantPageReqDto, TenantSaveReqDto } from './tenant.dto';

/**
 * 租户 Service，对应芋道 TenantServiceImpl。
 */
@Injectable()
export class TenantService extends TenantValidator {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
    private readonly roleService: RoleService,
    @Inject(forwardRef(() => PermissionService))
    private readonly permissionService: PermissionService,
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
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

  /** 创建租户 */
  async createTenant(reqVO: TenantSaveReqDto): Promise<bigint> {
    const username = reqVO.username;
    const password = reqVO.password;
    if (!username || !password) {
      throw exception0(400, '用户账号、密码不能为空');
    }
    const expireTime = this.requireExpireTime(reqVO.expireTime);
    // 校验租户名称是否重复
    await this.validateTenantNameDuplicate(reqVO.name, null);
    // 校验租户域名是否重复
    await this.validateTenantWebsiteDuplicate(reqVO.websites, null);
    // 校验套餐被禁用
    const tenantPackage = await this.validateTenantPackage(BigInt(reqVO.packageId));

    // 创建租户
    const tenant = await this.prisma.client.system_tenant.create({
      data: {
        name: reqVO.name,
        contact_name: reqVO.contactName,
        contact_mobile: reqVO.contactMobile ?? null,
        status: reqVO.status,
        websites: reqVO.websites ? reqVO.websites.join(',') : '',
        package_id: BigInt(reqVO.packageId),
        expire_time: expireTime,
        account_count: reqVO.accountCount,
      },
    });
    try {
      // 创建租户的管理员
      await RequestContext.runWithTenant(tenant.id, async () => {
        // 创建角色
        const roleId = await this.roleService.createRole(
          {
            name: '租户管理员',
            code: ROLE_CODE_TENANT_ADMIN,
            sort: 0,
            status: CommonStatusEnum.ENABLE,
            remark: '系统自动生成',
          },
          RoleTypeEnum.SYSTEM,
        );
        await this.permissionService.assignRoleMenu(
          roleId,
          parseJsonBigIntArray(tenantPackage.menu_ids),
        );
        // 创建用户，并分配角色
        const userId = await this.userService.createUser({
          username,
          password,
          nickname: reqVO.contactName,
          mobile: reqVO.contactMobile,
        });
        await this.permissionService.assignUserRole(userId, [roleId]);
        // 修改租户的管理员
        await this.prisma.client.system_tenant.updateMany({
          where: { id: tenant.id },
          data: { contact_user_id: userId, update_time: new Date() },
        });
      });
    } catch (error) {
      await this.cleanupCreatedTenant(tenant.id);
      throw error;
    }
    return tenant.id;
  }

  /** 修改租户 */
  async updateTenant(reqVO: TenantSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    // 校验存在
    const tenant = await this.validateUpdateTenant(id);
    const expireTime = this.requireExpireTime(reqVO.expireTime);
    // 校验租户名称是否重复
    await this.validateTenantNameDuplicate(reqVO.name, tenant.id);
    // 校验租户域名是否重复
    await this.validateTenantWebsiteDuplicate(reqVO.websites, tenant.id);
    // 校验套餐被禁用
    const tenantPackage = await this.validateTenantPackage(BigInt(reqVO.packageId));

    // 更新租户
    const data: Prisma.system_tenantUpdateManyMutationInput = {
      name: reqVO.name,
      contact_name: reqVO.contactName,
      status: reqVO.status,
      package_id: BigInt(reqVO.packageId),
      expire_time: expireTime,
      account_count: reqVO.accountCount,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.contactMobile !== undefined && reqVO.contactMobile !== null) {
      data.contact_mobile = reqVO.contactMobile;
    }
    if (reqVO.websites !== undefined && reqVO.websites !== null) {
      data.websites = reqVO.websites.join(',');
    }
    await this.prisma.client.system_tenant.updateMany({ where: { id: tenant.id }, data });

    // 如果套餐发生变化，则修改其角色的权限
    if (tenant.package_id !== BigInt(reqVO.packageId)) {
      await this.updateTenantRoleMenu(
        tenant.id,
        parseJsonBigIntArray(tenantPackage.menu_ids),
      );
    }
  }

  /** 修改租户角色的菜单权限 */
  async updateTenantRoleMenu(tenantId: bigint, menuIds: bigint[]): Promise<void> {
    await RequestContext.runWithTenant(tenantId, async () => {
      const roles = await this.prisma.client.system_role.findMany({
        orderBy: { id: 'asc' },
      });
      const packageMenuSet = new Set(menuIds.map((id) => id.toString()));
      for (const role of roles) {
        // 如果是租户管理员，重新分配其权限为租户套餐的权限
        if (role.code === ROLE_CODE_TENANT_ADMIN) {
          await this.permissionService.assignRoleMenu(role.id, menuIds);
          continue;
        }
        // 如果是其他角色，则去掉超过套餐的权限
        const roleMenuIds = await this.permissionService.getRoleMenuListByRoleId([role.id]);
        const intersection = roleMenuIds.filter((id) => packageMenuSet.has(id.toString()));
        await this.permissionService.assignRoleMenu(role.id, intersection);
      }
    });
  }

  /** 删除租户 */
  async deleteTenant(id: bigint): Promise<void> {
    await this.validateUpdateTenant(id);
    await this.prisma.client.system_tenant.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除租户 */
  async deleteTenantList(ids: bigint[]): Promise<void> {
    for (const id of ids) {
      await this.validateUpdateTenant(id);
    }
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_tenant.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得租户分页 */
  async getTenantPage(reqVO: TenantPageReqDto): Promise<PageResult<system_tenant>> {
    const where = this.buildTenantWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_tenant.count({ where }),
      this.prisma.client.system_tenant.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部租户，用于导出 */
  async getTenantListByFilters(reqVO: TenantPageReqDto): Promise<system_tenant[]> {
    const where = this.buildTenantWhere(reqVO);
    return this.prisma.client.system_tenant.findMany({
      where,
      orderBy: { id: 'desc' },
    });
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

  /** 按套餐编号获得租户数量 */
  async getTenantCountByPackageId(packageId: bigint): Promise<number> {
    return this.prisma.client.system_tenant.count({ where: { package_id: packageId } });
  }

  /** 按套餐编号获得租户列表 */
  async getTenantListByPackageId(packageId: bigint): Promise<system_tenant[]> {
    return this.prisma.client.system_tenant.findMany({
      where: { package_id: packageId },
      orderBy: { id: 'asc' },
    });
  }

  private requireExpireTime(value: number | string): Date {
    const expireTime = parseDateTimeValue(value);
    if (!expireTime) {
      throw exception0(400, '请求参数不正确:过期时间格式不正确');
    }
    return expireTime;
  }

  private async validateUpdateTenant(id: bigint | null): Promise<system_tenant> {
    const tenant = id === null ? null : await this.getTenant(id);
    if (!tenant) {
      throw exception(SystemErrorCodeConstants.TENANT_NOT_EXISTS);
    }
    // 内置租户，不允许删除
    if (tenant.package_id === 0n) {
      throw exception(SystemErrorCodeConstants.TENANT_CAN_NOT_UPDATE_SYSTEM);
    }
    return tenant;
  }

  private async validateTenantPackage(packageId: bigint): Promise<system_tenant_package> {
    const tenantPackage = await this.prisma.client.system_tenant_package.findFirst({
      where: { id: packageId },
    });
    if (!tenantPackage) {
      throw exception(SystemErrorCodeConstants.TENANT_PACKAGE_NOT_EXISTS);
    }
    if (tenantPackage.status === CommonStatusEnum.DISABLE) {
      throw exception(SystemErrorCodeConstants.TENANT_PACKAGE_DISABLE, tenantPackage.name);
    }
    return tenantPackage;
  }

  private async validateTenantNameDuplicate(
    name: string,
    excludeId: bigint | null,
  ): Promise<void> {
    const tenant = await this.prisma.client.system_tenant.findFirst({ where: { name } });
    if (!tenant) {
      return;
    }
    if (excludeId === null || tenant.id !== excludeId) {
      throw exception(SystemErrorCodeConstants.TENANT_NAME_DUPLICATE, name);
    }
  }

  private async validateTenantWebsiteDuplicate(
    websites: string[] | undefined | null,
    excludeId: bigint | null,
  ): Promise<void> {
    if (!websites || websites.length === 0) {
      return;
    }
    for (const website of websites) {
      const candidates = await this.prisma.client.system_tenant.findMany({
        where: { websites: { contains: website } },
      });
      const matched = candidates.find(
        (tenant) =>
          (excludeId === null || tenant.id !== excludeId) &&
          (tenant.websites ?? '')
            .split(',')
            .map((item) => item.trim())
            .includes(website),
      );
      if (matched) {
        throw exception(SystemErrorCodeConstants.TENANT_WEBSITE_DUPLICATE, website);
      }
    }
  }

  private buildTenantWhere(reqVO: TenantPageReqDto): Prisma.system_tenantWhereInput {
    const where: Prisma.system_tenantWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.contactName) {
      where.contact_name = { contains: reqVO.contactName };
    }
    if (reqVO.contactMobile) {
      where.contact_mobile = { contains: reqVO.contactMobile };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const range = parseDateTimeRange(reqVO.createTime);
    if (range) {
      where.create_time = { gte: range[0], lte: range[1] };
    }
    return where;
  }

  /** 创建租户中途失败时，补偿清理已写入的数据 */
  private async cleanupCreatedTenant(tenantId: bigint): Promise<void> {
    await RequestContext.runWithTenant(tenantId, async () => {
      const roles = await this.prisma.client.system_role.findMany({ select: { id: true } });
      const users = await this.prisma.client.system_users.findMany({ select: { id: true } });
      const roleIds = roles.map((role) => role.id);
      const userIds = users.map((user) => user.id);
      await this.prisma.client.$transaction(async (tx) => {
        if (userIds.length > 0) {
          await tx.system_user_role.updateMany({
            where: { user_id: { in: userIds } },
            data: { deleted: true },
          });
          await tx.system_user_post.updateMany({
            where: { user_id: { in: userIds } },
            data: { deleted: true },
          });
          await tx.system_users.updateMany({
            where: { id: { in: userIds } },
            data: { deleted: true },
          });
        }
        if (roleIds.length > 0) {
          await tx.system_role_menu.updateMany({
            where: { role_id: { in: roleIds } },
            data: { deleted: true },
          });
          await tx.system_role.updateMany({
            where: { id: { in: roleIds } },
            data: { deleted: true },
          });
        }
      });
    });
    await this.prisma.client.system_tenant.updateMany({
      where: { id: tenantId },
      data: { deleted: true, update_time: new Date() },
    });
  }
}
