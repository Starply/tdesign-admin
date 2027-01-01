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
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DictService } from './dict.service';
import {
  toDictDataRespVo,
  toDictDataSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { DictDataPageReqDto, DictDataSaveReqDto } from './dict-data.dto';
import { DictDataService } from './dict-data.service';

@ApiTags('管理后台 - 字典数据')
@Controller('system/dict-data')
export class DictDataController {
  constructor(
    private readonly dictDataService: DictDataService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:dict:create')
  @OperateLog('字典数据', '新增字典数据')
  @ApiOperation({ summary: '新增字典数据' })
  createDictData(@Body() reqVO: DictDataSaveReqDto) {
    return this.dictDataService.createDictData(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:dict:update')
  @OperateLog('字典数据', '修改字典数据')
  @ApiOperation({ summary: '修改字典数据' })
  async updateDictData(@Body() reqVO: DictDataSaveReqDto) {
    await this.dictDataService.updateDictData(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:dict:delete')
  @OperateLog('字典数据', '删除字典数据')
  @ApiOperation({ summary: '删除字典数据' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteDictData(@Query('id') id?: string) {
    await this.dictDataService.deleteDictData(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:dict:delete')
  @OperateLog('字典数据', '批量删除字典数据')
  @ApiOperation({ summary: '批量删除字典数据' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteDictDataList(@Query('ids') ids?: string | string[]) {
    await this.dictDataService.deleteDictDataList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得全部开启字典数据列表' })
  async getSimpleDictDataList() {
    const list = await this.dictDataService.getEnabledDictDataList();
    return list.map((dictData) => toDictDataSimpleRespVo(dictData));
  }

  @Get('page')
  @PreAuthorize('system:dict:query')
  @ApiOperation({ summary: '获得字典数据的分页列表' })
  async getDictDataPage(@Query() reqVO: DictDataPageReqDto) {
    const page = await this.dictDataService.getDictDataPage(reqVO);
    return new PageResult(
      page.list.map((dictData) => toDictDataRespVo(dictData)),
      page.total,
    );
  }

  @Get('get')
  @PreAuthorize('system:dict:query')
  @ApiOperation({ summary: '查询字典数据详细' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getDictData(@Query('id') id?: string) {
    const dictData = await this.dictDataService.getDictData(requireIdParam(id, 'id'));
    return dictData ? toDictDataRespVo(dictData) : null;
  }

  @Get('export-excel')
  @PreAuthorize('system:dict:export')
  @ApiOperation({ summary: '导出字典数据 Excel' })
  async exportDictDataExcel(@Query() reqVO: DictDataPageReqDto, @Res() response: Response) {
    const list = await this.dictDataService.getDictDataListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('common_status');
    const rows = list.map((dictData) => toDictDataRespVo(dictData));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '字典编码', key: 'id', width: 12 },
      { header: '字典排序', key: 'sort', width: 12 },
      { header: '字典标签', key: 'label', width: 20 },
      { header: '字典键值', key: 'value', width: 20 },
      { header: '字典类型', key: 'dictType', width: 24 },
      {
        header: '状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '字典数据.xls', buffer);
  }
}
