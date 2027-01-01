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
import {
  requireIdListParam,
  requireIdParam,
} from '../../system/utils/system.util';
import { toDataSourceConfigRespVo } from '../mappers/infra.mappers';
import { DataSourceConfigSaveReqDto } from './data-source-config.dto';
import { DataSourceConfigService } from './data-source-config.service';

@ApiTags('管理后台 - 数据源配置')
@Controller('infra/data-source-config')
export class DataSourceConfigController {
  constructor(private readonly dataSourceConfigService: DataSourceConfigService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('infra:data-source-config:create')
  @OperateLog('数据源配置', '创建数据源配置')
  @ApiOperation({ summary: '创建数据源配置' })
  createDataSourceConfig(@Body() reqVO: DataSourceConfigSaveReqDto) {
    return this.dataSourceConfigService.createDataSourceConfig(reqVO);
  }

  @Put('update')
  @PreAuthorize('infra:data-source-config:update')
  @OperateLog('数据源配置', '修改数据源配置')
  @ApiOperation({ summary: '修改数据源配置' })
  async updateDataSourceConfig(@Body() reqVO: DataSourceConfigSaveReqDto) {
    await this.dataSourceConfigService.updateDataSourceConfig(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('infra:data-source-config:delete')
  @OperateLog('数据源配置', '删除数据源配置')
  @ApiOperation({ summary: '删除数据源配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteDataSourceConfig(@Query('id') id?: string) {
    await this.dataSourceConfigService.deleteDataSourceConfig(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('infra:data-source-config:delete')
  @OperateLog('数据源配置', '批量删除数据源配置')
  @ApiOperation({ summary: '批量删除数据源配置' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteDataSourceConfigList(@Query('ids') ids?: string | string[]) {
    await this.dataSourceConfigService.deleteDataSourceConfigList(
      requireIdListParam(ids, 'ids'),
    );
    return true;
  }

  @Get('get')
  @PreAuthorize('infra:data-source-config:query')
  @ApiOperation({ summary: '获得数据源配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getDataSourceConfig(@Query('id') id?: string) {
    const config = await this.dataSourceConfigService.getDataSourceConfig(
      requireIdParam(id, 'id'),
    );
    return config ? toDataSourceConfigRespVo(config) : null;
  }

  @Get('list')
  @PreAuthorize('infra:data-source-config:query')
  @ApiOperation({ summary: '获得数据源配置列表' })
  async getDataSourceConfigList() {
    const list = await this.dataSourceConfigService.getDataSourceConfigList();
    return list.map((config) => toDataSourceConfigRespVo(config));
  }
}
