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
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DictService } from '../../system/dict/dict.service';
import {
  formatDateTime,
  requireIdListParam,
  requireIdParam,
} from '../../system/utils/system.util';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import { toConfigRespVo } from '../mappers/infra.mappers';
import { ConfigPageReqDto, ConfigSaveReqDto } from './config.dto';
import { ConfigService } from './config.service';

@ApiTags('管理后台 - 参数配置')
@Controller('infra/config')
export class ConfigController {
  constructor(
    private readonly configService: ConfigService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('infra:config:create')
  @OperateLog('参数配置', '创建参数配置')
  @ApiOperation({ summary: '创建参数配置' })
  createConfig(@Body() reqVO: ConfigSaveReqDto) {
    return this.configService.createConfig(reqVO);
  }

  @Put('update')
  @PreAuthorize('infra:config:update')
  @OperateLog('参数配置', '修改参数配置')
  @ApiOperation({ summary: '修改参数配置' })
  async updateConfig(@Body() reqVO: ConfigSaveReqDto) {
    await this.configService.updateConfig(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('infra:config:delete')
  @OperateLog('参数配置', '删除参数配置')
  @ApiOperation({ summary: '删除参数配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteConfig(@Query('id') id?: string) {
    await this.configService.deleteConfig(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('infra:config:delete')
  @OperateLog('参数配置', '批量删除参数配置')
  @ApiOperation({ summary: '批量删除参数配置' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteConfigList(@Query('ids') ids?: string | string[]) {
    await this.configService.deleteConfigList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('infra:config:query')
  @ApiOperation({ summary: '获得参数配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getConfig(@Query('id') id?: string) {
    const config = await this.configService.getConfig(requireIdParam(id, 'id'));
    return config ? toConfigRespVo(config) : null;
  }

  @Get('get-value-by-key')
  @ApiOperation({ summary: '根据参数键名查询参数值（不可见配置不返回）' })
  @ApiQuery({ name: 'key', required: true, description: '参数键名' })
  async getConfigKey(@Query('key') key?: string) {
    if (!key) {
      return null;
    }
    const config = await this.configService.getConfigByKey(key);
    if (!config) {
      return null;
    }
    if (!config.visible) {
      throw exception(InfraErrorCodeConstants.CONFIG_GET_VALUE_ERROR_IF_VISIBLE);
    }
    return config.value;
  }

  @Get('page')
  @PreAuthorize('infra:config:query')
  @ApiOperation({ summary: '获得参数配置分页' })
  async getConfigPage(@Query() reqVO: ConfigPageReqDto) {
    const page = await this.configService.getConfigPage(reqVO);
    return new PageResult(
      page.list.map((config) => toConfigRespVo(config)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('infra:config:export')
  @ApiOperation({ summary: '导出参数配置 Excel' })
  async exportConfigExcel(@Query() reqVO: ConfigPageReqDto, @Res() response: Response) {
    const list = await this.configService.getConfigListByFilters(reqVO);
    const [typeLabels, booleanLabels] = await Promise.all([
      this.dictService.getDictLabelMap('infra_config_type'),
      this.dictService.getDictLabelMap('infra_boolean_string'),
    ]);
    const rows = list.map((config) => toConfigRespVo(config));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '参数配置序号', key: 'id', width: 14 },
      { header: '参数分类', key: 'category', width: 16 },
      { header: '参数名称', key: 'name', width: 24 },
      { header: '参数键名', key: 'key', width: 28 },
      { header: '参数键值', key: 'value', width: 24 },
      {
        header: '参数类型',
        key: 'type',
        width: 14,
        value: (row) => typeLabels.get(String(row.type)) ?? String(row.type),
      },
      {
        header: '是否可见',
        key: 'visible',
        width: 12,
        value: (row) => booleanLabels.get(String(row.visible)) ?? String(row.visible),
      },
      { header: '备注', key: 'remark', width: 24 },
      {
        header: '创建时间',
        key: 'createTime',
        width: 22,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '参数配置.xls', buffer);
  }
}
