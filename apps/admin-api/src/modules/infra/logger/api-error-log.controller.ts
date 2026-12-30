import { Controller, Get, Put, Query, Res } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { RequestContext } from '../../../common/context/request-context';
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
import { toApiErrorLogRespVo } from '../mappers/infra.mappers';
import { ApiErrorLogPageReqDto } from './api-log.dto';
import { ApiErrorLogService } from './api-log.service';

@ApiTags('管理后台 - API 错误日志')
@Controller('infra/api-error-log')
export class ApiErrorLogController {
  constructor(
    private readonly apiErrorLogService: ApiErrorLogService,
    private readonly dictService: DictService,
  ) {}

  @Put('update-status')
  @PreAuthorize('infra:api-error-log:update-status')
  @ApiOperation({ summary: '更新 API 错误日志的处理状态' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  @ApiQuery({ name: 'processStatus', required: true, description: '处理状态' })
  async updateApiErrorLogProcess(
    @Query('id') id?: string,
    @Query('processStatus') processStatus?: string,
  ) {
    await this.apiErrorLogService.updateApiErrorLogProcess(
      requireIdParam(id, 'id'),
      Number(processStatus),
      RequestContext.getLoginUserId(),
    );
    return true;
  }

  @Get('get')
  @PreAuthorize('infra:api-error-log:query')
  @ApiOperation({ summary: '获得 API 错误日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getApiErrorLog(@Query('id') id?: string) {
    const log = await this.apiErrorLogService.getApiErrorLog(
      requireIdParam(id, 'id'),
    );
    return log ? toApiErrorLogRespVo(log) : null;
  }

  @Get('page')
  @PreAuthorize('infra:api-error-log:query')
  @ApiOperation({ summary: '获得 API 错误日志分页' })
  async getApiErrorLogPage(@Query() reqVO: ApiErrorLogPageReqDto) {
    const page = await this.apiErrorLogService.getApiErrorLogPage(reqVO);
    return new PageResult(
      page.list.map((log) => toApiErrorLogRespVo(log)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('infra:api-error-log:export')
  @ApiOperation({ summary: '导出 API 错误日志 Excel' })
  async exportApiErrorLogExcel(
    @Query() reqVO: ApiErrorLogPageReqDto,
    @Res() response: Response,
  ) {
    const list = await this.apiErrorLogService.getApiErrorLogListByFilters(reqVO);
    const processStatusLabels = await this.dictService.getDictLabelMap(
      'infra_api_error_log_process_status',
    );
    const rows = list.map((log) => toApiErrorLogRespVo(log));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '日志编号', key: 'id', width: 14 },
      { header: '应用名', key: 'applicationName', width: 20 },
      { header: '请求方法', key: 'requestMethod', width: 12 },
      { header: '请求地址', key: 'requestUrl', width: 36 },
      { header: '用户编号', key: 'userId', width: 14 },
      { header: '用户类型', key: 'userType', width: 12 },
      { header: '用户 IP', key: 'userIp', width: 18 },
      { header: '异常时间', key: 'exceptionTime', width: 22, value: (row) => formatDateTime(row.exceptionTime) },
      { header: '异常名称', key: 'exceptionName', width: 26 },
      { header: '异常消息', key: 'exceptionMessage', width: 36 },
      { header: '异常根因', key: 'exceptionRootCauseMessage', width: 36 },
      { header: '请求参数', key: 'requestParams', width: 30 },
      {
        header: '处理状态',
        key: 'processStatus',
        width: 14,
        value: (row) =>
          processStatusLabels.get(String(row.processStatus)) ?? String(row.processStatus),
      },
      { header: '处理时间', key: 'processTime', width: 22, value: (row) => formatDateTime(row.processTime) },
      { header: '处理用户', key: 'processUserId', width: 14 },
      { header: '创建时间', key: 'createTime', width: 22, value: (row) => formatDateTime(row.createTime) },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, 'API 错误日志.xls', buffer);
  }
}
