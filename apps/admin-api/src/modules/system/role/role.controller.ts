import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { buildExcelBuffer, sendExcel, type ExcelColumn } from '../../../common/utils/excel.util';
import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PageResult } from '../../../common/pojo/page-result';
import { DictService } from '../dict/dict.service';
import { toRoleRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { RolePageReqDto, RoleSaveReqDto } from './role.dto';
import { RoleService } from './role.service';

@ApiTags('管理后台 - 角色')
@Controller('system/role')
export class RoleController {
  constructor(
    private readonly roleService: RoleService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:role:create')
  @OperateLog('角色管理', '创建角色')
  @ApiOperation({ summary: '创建角色' })
  createRole(@Body() reqVO: RoleSaveReqDto) {
    return this.roleService.createRole(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:role:update')
  @OperateLog('角色管理', '修改角色')
  @ApiOperation({ summary: '修改角色' })
  async updateRole(@Body() reqVO: RoleSaveReqDto) {
    await this.roleService.updateRole(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:role:delete')
  @OperateLog('角色管理', '删除角色')
  @ApiOperation({ summary: '删除角色' })
  async deleteRole(@Query('id') id?: string) {
    await this.roleService.deleteRole(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:role:delete')
  @OperateLog('角色管理', '批量删除角色')
  @ApiOperation({ summary: '批量删除角色' })
  async deleteRoleList(@Query('ids') ids?: string | string[]) {
    await this.roleService.deleteRoleList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:role:query')
  @ApiOperation({ summary: '获得角色信息' })
  async getRole(@Query('id') id?: string) {
    const role = await this.roleService.getRole(requireIdParam(id, 'id'));
    return role ? toRoleRespVo(role) : null;
  }

  @Get('page')
  @PreAuthorize('system:role:query')
  @ApiOperation({ summary: '获得角色分页' })
  async getRolePage(@Query() reqVO: RolePageReqDto) {
    const page = await this.roleService.getRolePage(reqVO);
    return new PageResult(page.list.map((role) => toRoleRespVo(role)), page.total);
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获取角色精简信息列表' })
  async getSimpleRoleList() {
    const list = await this.roleService.getRoleListByStatus([CommonStatusEnum.ENABLE]);
    return [...list].sort((a, b) => a.sort - b.sort).map((role) => toRoleRespVo(role));
  }

  @Get('export-excel')
  @PreAuthorize('system:role:export')
  @ApiOperation({ summary: '导出角色 Excel' })
  async exportRoles(@Query() reqVO: RolePageReqDto, @Res() response: Response) {
    const list = await this.roleService.getRoleListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('common_status');
    const dataScopeLabels = await this.dictService.getDictLabelMap('system_data_scope');
    const rows = list.map((role) => toRoleRespVo(role));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '角色序号', key: 'id', width: 12 },
      { header: '角色名称', key: 'name', width: 20 },
      { header: '角色标志', key: 'code', width: 24 },
      { header: '角色排序', key: 'sort', width: 12 },
      {
        header: '角色状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
      {
        header: '数据范围',
        key: 'dataScope',
        width: 20,
        value: (row) => dataScopeLabels.get(String(row.dataScope)) ?? String(row.dataScope),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '角色数据.xls', buffer);
  }
}
