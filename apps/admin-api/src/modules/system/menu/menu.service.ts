import { Injectable } from '@nestjs/common';
import type { system_menu } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PrismaService } from '../../../framework/prisma/prisma.service';

const MENU_BATCH_SIZE = 1000;

/**
 * 菜单 Service，对应芋道 MenuServiceImpl。
 * 当前批次提供认证与权限校验所需查询，菜单 CRUD 随 system 模块后续批次补齐。
 */
@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得全部菜单 */
  async getAllMenuList() {
    return this.prisma.client.system_menu.findMany({ orderBy: { id: 'asc' } });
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

  /** 获得指定权限标识对应的菜单编号 */
  async getMenuIdListByPermission(permission: string): Promise<bigint[]> {
    const menus = await this.prisma.client.system_menu.findMany({
      where: { permission },
      select: { id: true },
    });
    return menus.map((menu) => menu.id);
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
}
