import { forwardRef, Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma, type system_menu } from '@prisma/client';

import { RequestContext } from '../../../common/context/request-context';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { ROLE_CODE_SUPER_ADMIN } from '../enums/system.enums';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { TenantService } from '../tenant/tenant.service';
import type { MenuListReqDto, MenuSaveReqDto } from './menu.dto';

const MENU_BATCH_SIZE = 1000;
const MENU_TYPE_DIR = 1;
const MENU_TYPE_MENU = 2;
const MENU_TYPE_BUTTON = 3;

/**
 * 菜单 Service，对应芋道 MenuServiceImpl。
 */
@Injectable()
export class MenuService {
  private readonly logger = new Logger(MenuService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(forwardRef(() => TenantService))
    private readonly tenantService: TenantService,
  ) {}

  /** 获得全部菜单 */
  async getAllMenuList(): Promise<system_menu[]> {
    return this.prisma.client.system_menu.findMany({ orderBy: { id: 'asc' } });
  }

  /** 获得菜单 */
  async getMenu(id: bigint): Promise<system_menu | null> {
    return this.prisma.client.system_menu.findFirst({ where: { id } });
  }

  /** 按编号集合获得菜单列表，分批查询避免 IN 超过 1000 项 */
  async getMenuList(ids: bigint[]): Promise<system_menu[]> {
    if (ids.length === 0) {
      return [];
    }
    const uniqueIds = [...new Set(ids.map((id) => id.toString()))].map((id) => BigInt(id));
    const menus: system_menu[] = [];
    for (let index = 0; index < uniqueIds.length; index += MENU_BATCH_SIZE) {
      const batchIds = uniqueIds.slice(index, index + MENU_BATCH_SIZE);
      const batch = await this.prisma.client.system_menu.findMany({
        where: { id: { in: batchIds } },
        orderBy: { id: 'asc' },
      });
      menus.push(...batch);
    }
    return menus;
  }

  /** 按查询条件获得菜单列表 */
  async getMenuListByReq(reqVO: MenuListReqDto): Promise<system_menu[]> {
    return this.prisma.client.system_menu.findMany({
      where: {
        ...(reqVO.name ? { name: { contains: reqVO.name } } : {}),
        ...(reqVO.status !== undefined && reqVO.status !== null ? { status: reqVO.status } : {}),
      },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * 获得当前租户可见的菜单列表：
   * 登录租户内为超级管理员时不受租户套餐限制；否则按租户套餐的菜单编号过滤。
   */
  async getMenuListByTenant(reqVO: MenuListReqDto): Promise<system_menu[]> {
    const menus = await this.getMenuListByReq(reqVO);
    const loginUser = RequestContext.getLoginUser();
    if (loginUser && loginUser.tenantId !== undefined) {
      const isSuperAdmin = await RequestContext.runWithTenant(loginUser.tenantId, () =>
        this.hasSuperAdminRole(loginUser.id),
      );
      if (isSuperAdmin) {
        return menus;
      }
    }
    let result = menus;
    await this.tenantService.handleTenantMenu((menuIds) => {
      result = menus.filter((menu) => menuIds.has(menu.id.toString()));
    });
    return result;
  }

  /** 获得指定权限标识对应的菜单编号 */
  async getMenuIdListByPermission(permission: string): Promise<bigint[]> {
    const menus = await this.prisma.client.system_menu.findMany({
      where: { permission },
      select: { id: true },
    });
    return menus.map((menu) => menu.id);
  }

  /** 创建菜单 */
  async createMenu(reqVO: MenuSaveReqDto): Promise<bigint> {
    const parentId = BigInt(reqVO.parentId);
    await this.validateParentMenu(parentId, null);
    await this.validateMenuName(parentId, reqVO.name, null);
    await this.validateMenuComponentName(reqVO.componentName, null);

    const data = this.buildMenuData(reqVO, true) as Prisma.system_menuUncheckedCreateInput;
    const created = await this.prisma.client.system_menu.create({ data });
    await this.redis.deleteByPattern('permission_menu_ids*');
    return created.id;
  }

  /** 修改菜单 */
  async updateMenu(reqVO: MenuSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    if (id === null || !(await this.getMenu(id))) {
      throw exception(SystemErrorCodeConstants.MENU_NOT_EXISTS);
    }
    const parentId = BigInt(reqVO.parentId);
    await this.validateParentMenu(parentId, id);
    await this.validateMenuName(parentId, reqVO.name, id);
    await this.validateMenuComponentName(reqVO.componentName, id);

    const data = this.buildMenuData(reqVO, false) as Prisma.system_menuUncheckedUpdateManyInput;
    await this.prisma.client.system_menu.updateMany({
      where: { id },
      data: { ...data, update_time: new Date() },
    });
    await this.redis.deleteByPattern('permission_menu_ids*');
  }

  /** 删除菜单 */
  async deleteMenu(id: bigint): Promise<void> {
    const childrenCount = await this.prisma.client.system_menu.count({
      where: { parent_id: id },
    });
    if (childrenCount > 0) {
      throw exception(SystemErrorCodeConstants.MENU_EXISTS_CHILDREN);
    }
    if (!(await this.getMenu(id))) {
      throw exception(SystemErrorCodeConstants.MENU_NOT_EXISTS);
    }
    await this.deleteMenuListInternal([id]);
  }

  /** 批量删除菜单 */
  async deleteMenuList(ids: bigint[]): Promise<void> {
    for (const id of ids) {
      const childrenCount = await this.prisma.client.system_menu.count({
        where: { parent_id: id },
      });
      if (childrenCount > 0) {
        throw exception(SystemErrorCodeConstants.MENU_EXISTS_CHILDREN);
      }
    }
    await this.deleteMenuListInternal(ids);
  }

  /**
   * 过滤掉禁用的菜单，以及父级被禁用或父级不存在的菜单。
   * 与芋道 MenuServiceImpl.filterDisableMenus 逻辑保持一致。
   */
  filterDisableMenus(menuList: system_menu[]): system_menu[] {
    if (menuList.length === 0) {
      return [];
    }
    const menuMap = new Map<string, system_menu>();
    for (const menu of menuList) {
      menuMap.set(menu.id.toString(), menu);
    }
    const disabledCache = new Set<string>();

    const isMenuDisabled = (node: system_menu): boolean => {
      const key = node.id.toString();
      if (disabledCache.has(key)) {
        return true;
      }
      if (node.status === CommonStatusEnum.DISABLE) {
        disabledCache.add(key);
        return true;
      }
      if (node.parent_id === 0n) {
        return false;
      }
      const parent = menuMap.get(node.parent_id.toString());
      if (!parent || isMenuDisabled(parent)) {
        disabledCache.add(key);
        return true;
      }
      return false;
    };

    return menuList.filter((menu) => !isMenuDisabled(menu));
  }

  private buildMenuData(reqVO: MenuSaveReqDto, isCreate: boolean): Record<string, unknown> {
    const data: Record<string, unknown> = {
      name: reqVO.name,
      type: reqVO.type,
      sort: reqVO.sort,
      parent_id: BigInt(reqVO.parentId),
      status: reqVO.status,
    };
    if (reqVO.permission !== undefined) {
      data.permission = reqVO.permission;
    } else if (isCreate) {
      data.permission = '';
    }
    if (reqVO.path !== undefined) {
      data.path = reqVO.path;
    } else if (isCreate) {
      data.path = '';
    }
    if (reqVO.icon !== undefined) {
      data.icon = reqVO.icon;
    } else if (isCreate) {
      data.icon = '#';
    }
    if (reqVO.component !== undefined) {
      data.component = reqVO.component;
    } else if (isCreate) {
      data.component = null;
    }
    if (reqVO.componentName !== undefined) {
      data.component_name = reqVO.componentName;
    } else if (isCreate) {
      data.component_name = null;
    }
    if (reqVO.visible !== undefined) {
      data.visible = reqVO.visible;
    } else if (isCreate) {
      data.visible = true;
    }
    if (reqVO.keepAlive !== undefined) {
      data.keep_alive = reqVO.keepAlive;
    } else if (isCreate) {
      data.keep_alive = true;
    }
    if (reqVO.alwaysShow !== undefined) {
      data.always_show = reqVO.alwaysShow;
    } else if (isCreate) {
      data.always_show = true;
    }
    // 按钮类型无需路由地址、组件、图标等属性，置为空字符串
    if (reqVO.type === MENU_TYPE_BUTTON) {
      data.path = '';
      data.component = '';
      data.component_name = '';
      data.icon = '';
    }
    return data;
  }

  private async deleteMenuListInternal(ids: bigint[]): Promise<void> {
    const uniqueIds = [...new Set(ids.map((id) => id.toString()))].map((id) => BigInt(id));
    if (uniqueIds.length > 0) {
      await this.prisma.client.$transaction(async (tx) => {
        await tx.system_menu.updateMany({
          where: { id: { in: uniqueIds } },
          data: { deleted: true },
        });
        await tx.system_role_menu.updateMany({
          where: { menu_id: { in: uniqueIds } },
          data: { deleted: true },
        });
      });
    }
    await this.redis.deleteByPattern('permission_menu_ids*');
    await this.redis.deleteByPattern('menu_role_ids*');
  }

  /** 校验父菜单是否合法 */
  private async validateParentMenu(parentId: bigint, childId: bigint | null): Promise<void> {
    if (parentId === 0n) {
      return;
    }
    if (childId !== null && parentId === childId) {
      throw exception(SystemErrorCodeConstants.MENU_PARENT_ERROR);
    }
    const parent = await this.getMenu(parentId);
    if (!parent) {
      throw exception(SystemErrorCodeConstants.MENU_PARENT_NOT_EXISTS);
    }
    if (parent.type !== MENU_TYPE_DIR && parent.type !== MENU_TYPE_MENU) {
      throw exception(SystemErrorCodeConstants.MENU_PARENT_NOT_DIR_OR_MENU);
    }
  }

  /** 校验同一父菜单下是否存在同名菜单 */
  private async validateMenuName(
    parentId: bigint,
    name: string,
    id: bigint | null,
  ): Promise<void> {
    const menu = await this.prisma.client.system_menu.findFirst({
      where: { parent_id: parentId, name },
    });
    if (!menu) {
      return;
    }
    if (id === null || menu.id !== id) {
      throw exception(SystemErrorCodeConstants.MENU_NAME_DUPLICATE);
    }
  }

  /** 校验菜单组件名是否唯一 */
  private async validateMenuComponentName(
    componentName: string | undefined,
    id: bigint | null,
  ): Promise<void> {
    if (!componentName || !componentName.trim()) {
      return;
    }
    const menu = await this.prisma.client.system_menu.findFirst({
      where: { component_name: componentName },
    });
    if (!menu) {
      return;
    }
    if (id === null || menu.id !== id) {
      throw exception(SystemErrorCodeConstants.MENU_COMPONENT_NAME_DUPLICATE);
    }
  }

  /** 判断用户在指定租户下是否拥有超级管理员角色 */
  private async hasSuperAdminRole(userId: bigint): Promise<boolean> {
    const userRoles = await this.prisma.client.system_user_role.findMany({
      where: { user_id: userId },
      select: { role_id: true },
    });
    const roleIds = [...new Set(userRoles.map((item) => item.role_id.toString()))].map((id) =>
      BigInt(id),
    );
    if (roleIds.length === 0) {
      return false;
    }
    const role = await this.prisma.client.system_role.findFirst({
      where: { id: { in: roleIds }, code: ROLE_CODE_SUPER_ADMIN, status: CommonStatusEnum.ENABLE },
      select: { id: true },
    });
    if (!role) {
      this.logger.debug(`用户(${userId.toString()})在当前租户下不是超级管理员`);
    }
    return role !== null;
  }
}
