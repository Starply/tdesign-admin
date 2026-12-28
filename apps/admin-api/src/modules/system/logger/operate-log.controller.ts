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
import { toOperateLogRespVo } from '../mappers/system.mappers';
import { requireIdParam } from '../utils/system.util';
import { OperateLogPageReqDto } from './operate-log.dto';
import { OperateLogService } from './operate-log.service';

@ApiTags('管理后台 - 操作日志')
@Controller('system/operate-log')
export class OperateLogController {
  constructor(
    private readonly operateLogService: OperateLogService,
    private readonly dictService: DictService,
  ) {}

  @Get('get')
  @PreAuthorize('system:operate-log:query')
  @ApiOperation({ summary: '查看操作日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getOperateLog(@Query('id') id?: string) {
    const operateLog = await this.operateLogService.getOperateLog(requireIdParam(id, 'id'));
    if (!operateLog) {
      return null;
    }
    const userMap = await this.operateLogService.getUserMap([operateLog.user_id]);
    return toOperateLogRespVo(operateLog, userMap);
  }

  @Get('page')
  @PreAuthorize('system:operate-log:query')
  @ApiOperation({ summary: '查看操作日志分页列表' })
  async getOperateLogPage(@Query() reqVO: OperateLogPageReqDto) {
    const page = await this.operateLogService.getOperateLogPage(reqVO);
    const userMap = await this.operateLogService.getUserMap(
      page.list.map((operateLog) => operateLog.user_id),
    );
    return new PageResult(
      page.list.map((operateLog) => toOperateLogRespVo(operateLog, userMap)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('system:operate-log:export')
  @ApiOperation({ summary: '导出操作日志 Excel' })
  async exportOperateLogExcel(@Query() reqVO: OperateLogPageReqDto, @Res() response: Response) {
    const list = await this.operateLogService.getOperateLogListByFilters(reqVO);
    const userMap = await this.operateLogService.getUserMap(
      list.map((operateLog) => operateLog.user_id),
    );
    const userTypeLabels = await this.dictService.getDictLabelMap('user_type');
    const rows = list.map((operateLog) => toOperateLogRespVo(operateLog, userMap));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '日志编号', key: 'id', width: 12 },
      { header: '操作人', key: 'userName', width: 16 },
      {
        header: '用户类型',
        key: 'userType',
        width: 12,
        value: (row) => userTypeLabels.get(String(row.userType)) ?? String(row.userType),
      },
      { header: '操作模块类型', key: 'type', width: 18 },
      { header: '操作名', key: 'subType', width: 18 },
      { header: '操作模块业务编号', key: 'bizId', width: 18 },
    ];
    const buffer = await buildExcelBuffer('数据列表', columns, rows);
    sendExcel(response, '操作日志.xls', buffer);
  }
}
