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
  toDictTypeRespVo,
  toDictTypeSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { DictTypePageReqDto, DictTypeSaveReqDto } from './dict-type.dto';
import { DictTypeService } from './dict-type.service';

@ApiTags('管理后台 - 字典类型')
@Controller('system/dict-type')
export class DictTypeController {
  constructor(
    private readonly dictTypeService: DictTypeService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:dict:create')
  @OperateLog('字典类型', '创建字典类型')
  @ApiOperation({ summary: '创建字典类型' })
  createDictType(@Body() reqVO: DictTypeSaveReqDto) {
    return this.dictTypeService.createDictType(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:dict:update')
  @OperateLog('字典类型', '修改字典类型')
  @ApiOperation({ summary: '修改字典类型' })
  async updateDictType(@Body() reqVO: DictTypeSaveReqDto) {
    await this.dictTypeService.updateDictType(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:dict:delete')
  @OperateLog('字典类型', '删除字典类型')
  @ApiOperation({ summary: '删除字典类型' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteDictType(@Query('id') id?: string) {
    await this.dictTypeService.deleteDictType(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:dict:delete')
  @OperateLog('字典类型', '批量删除字典类型')
  @ApiOperation({ summary: '批量删除字典类型' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteDictTypeList(@Query('ids') ids?: string | string[]) {
    await this.dictTypeService.deleteDictTypeList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('page')
  @PreAuthorize('system:dict:query')
  @ApiOperation({ summary: '获得字典类型的分页列表' })
  async getDictTypePage(@Query() reqVO: DictTypePageReqDto) {
    const page = await this.dictTypeService.getDictTypePage(reqVO);
    return new PageResult(
      page.list.map((dictType) => toDictTypeRespVo(dictType)),
      page.total,
    );
  }

  @Get('get')
  @PreAuthorize('system:dict:query')
  @ApiOperation({ summary: '查询字典类型详细' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getDictType(@Query('id') id?: string) {
    const dictType = await this.dictTypeService.getDictType(requireIdParam(id, 'id'));
    return dictType ? toDictTypeRespVo(dictType) : null;
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得全部字典类型列表（开启 + 禁用）' })
  async getSimpleDictTypeList() {
    const list = await this.dictTypeService.getDictTypeList();
    return list.map((dictType) => toDictTypeSimpleRespVo(dictType));
  }

  @Get('export-excel')
  @PreAuthorize('system:dict:query')
  @ApiOperation({ summary: '导出字典类型 Excel' })
  async exportDictTypeExcel(@Query() reqVO: DictTypePageReqDto, @Res() response: Response) {
    const list = await this.dictTypeService.getDictTypeListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('common_status');
    const rows = list.map((dictType) => toDictTypeRespVo(dictType));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '字典主键', key: 'id', width: 12 },
      { header: '字典名称', key: 'name', width: 24 },
      { header: '字典类型', key: 'type', width: 24 },
      {
        header: '状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '字典类型.xls', buffer);
  }
}
