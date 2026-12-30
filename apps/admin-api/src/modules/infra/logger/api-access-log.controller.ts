import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DictService } from '../../system/dict/dict.service';
import {
  formatDateTime,
  requireIdParam,
} from '../../system/utils/system.util';
import { toApiAccessLogRespVo } from '../mappers/infra.mappers';
import { ApiAccessLogPageReqDto } from './api-log.dto';
import { ApiAccessLogService } from './api-log.service';

@ApiTags('管理后台 - API 访问日志')
@Controller('infra/api-access-log')
export class ApiAccessLogController {
  constructor(
    private readonly apiAccessLogService: ApiAccessLogService,
    private readonly dictService: DictService,
  ) {}

  @Get('get')
  @PreAuthorize('infra:api-access-log:query')
  @ApiOperation({ summary: '获得 API 访问日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getApiAccessLog(@Query('id') id?: string) {
    const log = await this.apiAccessLogService.getApiAccessLog(
      requireIdParam(id, 'id'),
    );
    return log ? toApiAccessLogRespVo(log) : null;
  }

  @Get('page')
  @PreAuthorize('infra:api-access-log:query')
  @ApiOperation({ summary: '获得 API 访问日志分页' })
  async getApiAccessLogPage(@Query() reqVO: ApiAccessLogPageReqDto) {
    const page = await this.apiAccessLogService.getApiAccessLogPage(reqVO);
    return new PageResult(
      page.list.map((log) => toApiAccessLogRespVo(log)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('infra:api-access-log:export')
  @ApiOperation({ summary: '导出 API 访问日志 Excel' })
  async exportApiAccessLogExcel(
    @Query() reqVO: ApiAccessLogPageReqDto,
    @Res() response: Response,
  ) {
    const list = await this.apiAccessLogService.getApiAccessLogListByFilters(reqVO);
    const operateTypeLabels = await this.dictService.getDictLabelMap('infra_operate_type');
    const rows = list.map((log) => toApiAccessLogRespVo(log));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '日志编号', key: 'id', width: 14 },
      { header: '应用名', key: 'applicationName', width: 20 },
      { header: '请求方法', key: 'requestMethod', width: 12 },
      { header: '请求地址', key: 'requestUrl', width: 36 },
      { header: '操作模块', key: 'operateModule', width: 20 },
      { header: '操作名', key: 'operateName', width: 20 },
      {
        header: '操作类型',
        key: 'operateType',
        width: 14,
        value: (row) =>
          row.operateType === null || row.operateType === undefined
            ? ''
            : operateTypeLabels.get(String(row.operateType)) ?? String(row.operateType),
      },
      { header: '用户编号', key: 'userId', width: 14 },
      { header: '用户类型', key: 'userType', width: 12 },
      { header: '用户 IP', key: 'userIp', width: 18 },
      { header: '请求参数', key: 'requestParams', width: 30 },
      { header: '返回结果', key: 'responseBody', width: 30 },
      { header: '开始时间', key: 'beginTime', width: 22, value: (row) => formatDateTime(row.beginTime) },
      { header: '结束时间', key: 'endTime', width: 22, value: (row) => formatDateTime(row.endTime) },
      { header: '执行时长', key: 'duration', width: 12 },
      { header: '结果码', key: 'resultCode', width: 12 },
      { header: '结果提示', key: 'resultMsg', width: 24 },
      { header: '创建时间', key: 'createTime', width: 22, value: (row) => formatDateTime(row.createTime) },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, 'API 访问日志.xls', buffer);
  }
}
