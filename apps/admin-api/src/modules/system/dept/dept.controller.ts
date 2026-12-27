import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { toDeptRespVo, toDeptSimpleRespVo } from '../mappers/system.mappers';
import { DeptListReqDto } from './dept.dto';
import { DeptService } from './dept.service';

@ApiTags('管理后台 - 部门')
@Controller('system/dept')
export class DeptController {
  constructor(private readonly deptService: DeptService) {}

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
}
