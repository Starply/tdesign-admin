import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { toMenuRespVo, toMenuSimpleRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { MenuListReqDto, MenuSaveReqDto } from './menu.dto';
import { MenuService } from './menu.service';

@ApiTags('管理后台 - 菜单')
@Controller('system/menu')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:menu:create')
  @OperateLog('菜单管理', '创建菜单')
  @ApiOperation({ summary: '创建菜单' })
  createMenu(@Body() reqVO: MenuSaveReqDto) {
    return this.menuService.createMenu(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:menu:update')
  @OperateLog('菜单管理', '修改菜单')
  @ApiOperation({ summary: '修改菜单' })
  async updateMenu(@Body() reqVO: MenuSaveReqDto) {
    await this.menuService.updateMenu(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:menu:delete')
  @OperateLog('菜单管理', '删除菜单')
  @ApiOperation({ summary: '删除菜单' })
  async deleteMenu(@Query('id') id?: string) {
    await this.menuService.deleteMenu(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:menu:delete')
  @OperateLog('菜单管理', '批量删除菜单')
  @ApiOperation({ summary: '批量删除菜单' })
  async deleteMenuList(@Query('ids') ids?: string | string[]) {
    await this.menuService.deleteMenuList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('list')
  @PreAuthorize('system:menu:query')
  @ApiOperation({ summary: '获取菜单列表' })
  async getMenuList(@Query() reqVO: MenuListReqDto) {
    const list = await this.menuService.getMenuListByTenant(reqVO);
    return [...list].sort((a, b) => a.sort - b.sort).map((menu) => toMenuRespVo(menu));
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获取菜单精简信息列表' })
  async getSimpleMenuList() {
    let list = await this.menuService.getMenuListByTenant({
      status: CommonStatusEnum.ENABLE,
    });
    list = this.menuService.filterDisableMenus(list);
    return [...list].sort((a, b) => a.sort - b.sort).map((menu) => toMenuSimpleRespVo(menu));
  }

  @Get('get')
  @PreAuthorize('system:menu:query')
  @ApiOperation({ summary: '获取菜单信息' })
  async getMenu(@Query('id') id?: string) {
    const menu = await this.menuService.getMenu(requireIdParam(id, 'id'));
    return menu ? toMenuRespVo(menu) : null;
  }
}
