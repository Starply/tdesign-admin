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
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { toDeptRespVo, toDeptSimpleRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { DeptListReqDto, DeptSaveReqDto } from './dept.dto';
import { DeptService } from './dept.service';

@ApiTags('管理后台 - 部门')
@Controller('system/dept')
export class DeptController {
  constructor(private readonly deptService: DeptService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:dept:create')
  @OperateLog('部门管理', '创建部门')
  @ApiOperation({ summary: '创建部门' })
  createDept(@Body() reqVO: DeptSaveReqDto) {
    return this.deptService.createDept(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:dept:update')
  @OperateLog('部门管理', '更新部门')
  @ApiOperation({ summary: '更新部门' })
  async updateDept(@Body() reqVO: DeptSaveReqDto) {
    await this.deptService.updateDept(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:dept:delete')
  @OperateLog('部门管理', '删除部门')
  @ApiOperation({ summary: '删除部门' })
  @ApiQuery({ name: 'id', required: true, description: '部门编号' })
  async deleteDept(@Query('id') id?: string) {
    await this.deptService.deleteDept(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:dept:delete')
  @OperateLog('部门管理', '批量删除部门')
  @ApiOperation({ summary: '批量删除部门' })
  @ApiQuery({ name: 'ids', required: true, description: '部门编号列表，逗号分隔' })
  async deleteDeptList(@Query('ids') ids?: string | string[]) {
    await this.deptService.deleteDeptList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('list')
  @PreAuthorize('system:dept:query')
  @ApiOperation({ summary: '获取部门列表' })
  async getDeptList(@Query() reqVO: DeptListReqDto) {
    const list = await this.deptService.getDeptList(reqVO);
    return list.map((dept) => toDeptRespVo(dept));
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获取部门精简信息列表' })
  async getSimpleDeptList() {
    const list = await this.deptService.getDeptList({ status: CommonStatusEnum.ENABLE });
    return list.map((dept) => toDeptSimpleRespVo(dept));
  }

  @Get('get')
  @PreAuthorize('system:dept:query')
  @ApiOperation({ summary: '获得部门信息' })
  @ApiQuery({ name: 'id', required: true, description: '部门编号' })
  async getDept(@Query('id') id?: string) {
    const dept = await this.deptService.getDept(requireIdParam(id, 'id'));
    return dept ? toDeptRespVo(dept) : null;
  }
}
