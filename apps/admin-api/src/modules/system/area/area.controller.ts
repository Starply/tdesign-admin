import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { AreaService } from './area.service';

@ApiTags('管理后台 - 地区')
@Controller('system/area')
export class AreaController {
  constructor(private readonly areaService: AreaService) {}

  @Get('tree')
  @ApiOperation({ summary: '获得地区树' })
  getAreaTree() {
    return this.areaService.getAreaTree();
  }

  @Get('get-by-ip')
  @ApiOperation({ summary: '获得 IP 对应的地区名' })
  @ApiQuery({ name: 'ip', required: true, description: 'IP 地址' })
  getAreaByIp(@Query('ip') ip?: string) {
    if (!ip) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'ip'",
      );
    }
    return this.areaService.getAreaNameByIp(ip);
  }
}
