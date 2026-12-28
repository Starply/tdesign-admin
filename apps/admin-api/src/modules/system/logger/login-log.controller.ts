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
import { DictService } from '../dict/dict.service';
import { toLoginLogRespVo } from '../mappers/system.mappers';
import { formatDateTime, requireIdParam } from '../utils/system.util';
import { LoginLogPageReqDto } from './login-log.dto';
import { LoginLogService } from './login-log.service';

@ApiTags('管理后台 - 登录日志')
@Controller('system/login-log')
export class LoginLogController {
  constructor(
    private readonly loginLogService: LoginLogService,
    private readonly dictService: DictService,
  ) {}

  @Get('get')
  @PreAuthorize('system:login-log:query')
  @ApiOperation({ summary: '获得登录日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getLoginLog(@Query('id') id?: string) {
    const loginLog = await this.loginLogService.getLoginLog(requireIdParam(id, 'id'));
    return loginLog ? toLoginLogRespVo(loginLog) : null;
  }

  @Get('page')
  @PreAuthorize('system:login-log:query')
  @ApiOperation({ summary: '获得登录日志分页列表' })
  async getLoginLogPage(@Query() reqVO: LoginLogPageReqDto) {
    const page = await this.loginLogService.getLoginLogPage(reqVO);
    return new PageResult(
      page.list.map((loginLog) => toLoginLogRespVo(loginLog)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('system:login-log:export')
  @ApiOperation({ summary: '导出登录日志 Excel' })
  async exportLoginLogExcel(@Query() reqVO: LoginLogPageReqDto, @Res() response: Response) {
    const list = await this.loginLogService.getLoginLogListByFilters(reqVO);
    const logTypeLabels = await this.dictService.getDictLabelMap('system_login_type');
    const resultLabels = await this.dictService.getDictLabelMap('system_login_result');
    const rows = list.map((loginLog) => toLoginLogRespVo(loginLog));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '日志主键', key: 'id', width: 12 },
      {
        header: '日志类型',
        key: 'logType',
        width: 14,
        value: (row) => logTypeLabels.get(String(row.logType)) ?? String(row.logType),
      },
      { header: '用户账号', key: 'username', width: 18 },
      {
        header: '登录结果',
        key: 'result',
        width: 14,
        value: (row) => resultLabels.get(String(row.result)) ?? String(row.result),
      },
      { header: '登录 IP', key: 'userIp', width: 18 },
      { header: '浏览器 UA', key: 'userAgent', width: 32 },
      {
        header: '登录时间',
        key: 'createTime',
        width: 22,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据列表', columns, rows);
    sendExcel(response, '登录日志.xls', buffer);
  }
}
