import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { TenantService } from '../tenant/tenant.service';
import { requireIdParam, toBigIntIds, toNumberIds } from '../utils/system.util';
import {
  PermissionAssignRoleDataScopeReqDto,
  PermissionAssignRoleMenuReqDto,
  PermissionAssignUserRoleReqDto,
} from './permission.dto';
import { PermissionService } from './permission.service';

@ApiTags('管理后台 - 权限')
@Controller('system/permission')
export class PermissionController {
  constructor(
    private readonly permissionService: PermissionService,
    private readonly tenantService: TenantService,
  ) {}

  @Get('list-role-menus')
  @PreAuthorize('system:permission:assign-role-menu')
  @ApiOperation({ summary: '获得角色拥有的菜单编号' })
  async getRoleMenuList(@Query('roleId') roleId?: string) {
    const ids = await this.permissionService.getRoleMenuListByRoleId([
      requireIdParam(roleId, 'roleId'),
    ]);
    return toNumberIds(ids).sort((a, b) => a - b);
  }

  @Post('assign-role-menu')
  @HttpCode(200)
  @PreAuthorize('system:permission:assign-role-menu')
  @OperateLog('权限分配', '赋予角色菜单')
  @ApiOperation({ summary: '赋予角色菜单' })
  async assignRoleMenu(@Body() reqVO: PermissionAssignRoleMenuReqDto) {
    let menuIds = toBigIntIds(reqVO.menuIds);
    // 开启多租户时，过滤掉当前租户未开通的菜单
    await this.tenantService.handleTenantMenu((tenantMenuIds) => {
      menuIds = menuIds.filter((menuId) => tenantMenuIds.has(menuId.toString()));
    });
    await this.permissionService.assignRoleMenu(BigInt(reqVO.roleId), menuIds);
    return true;
  }

  @Post('assign-role-data-scope')
  @HttpCode(200)
  @PreAuthorize('system:permission:assign-role-data-scope')
  @OperateLog('权限分配', '赋予角色数据权限')
  @ApiOperation({ summary: '赋予角色数据权限' })
  async assignRoleDataScope(@Body() reqVO: PermissionAssignRoleDataScopeReqDto) {
    await this.permissionService.assignRoleDataScope(
      BigInt(reqVO.roleId),
      reqVO.dataScope,
      reqVO.dataScopeDeptIds ?? [],
    );
    return true;
  }

  @Get('list-user-roles')
  @PreAuthorize('system:permission:assign-user-role')
  @ApiOperation({ summary: '获得管理员拥有的角色编号列表' })
  async listAdminRoles(@Query('userId') userId?: string) {
    const ids = await this.permissionService.getUserRoleIdListByUserId(
      requireIdParam(userId, 'userId'),
    );
    return toNumberIds(ids);
  }

  @Post('assign-user-role')
  @HttpCode(200)
  @PreAuthorize('system:permission:assign-user-role')
  @OperateLog('权限分配', '赋予用户角色')
  @ApiOperation({ summary: '赋予用户角色' })
  async assignUserRole(@Body() reqVO: PermissionAssignUserRoleReqDto) {
    await this.permissionService.assignUserRole(BigInt(reqVO.userId), toBigIntIds(reqVO.roleIds));
    return true;
  }
}
