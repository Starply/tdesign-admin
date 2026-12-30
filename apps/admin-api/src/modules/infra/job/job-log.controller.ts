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
import { toJobLogRespVo } from '../mappers/infra.mappers';
import { JobLogPageReqDto } from './job.dto';
import { JobService } from './job.service';

@ApiTags('管理后台 - 定时任务日志')
@Controller('infra/job-log')
export class JobLogController {
  constructor(
    private readonly jobService: JobService,
    private readonly dictService: DictService,
  ) {}

  @Get('get')
  @PreAuthorize('infra:job:query')
  @ApiOperation({ summary: '获得定时任务日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getJobLog(@Query('id') id?: string) {
    const log = await this.jobService.getJobLog(requireIdParam(id, 'id'));
    return log ? toJobLogRespVo(log) : null;
  }

  @Get('page')
  @PreAuthorize('infra:job:query')
  @ApiOperation({ summary: '获得定时任务日志分页' })
  async getJobLogPage(@Query() reqVO: JobLogPageReqDto) {
    const page = await this.jobService.getJobLogPage(reqVO);
    return new PageResult(
      page.list.map((log) => toJobLogRespVo(log)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('infra:job:export')
  @ApiOperation({ summary: '导出定时任务日志 Excel' })
  async exportJobLogExcel(
    @Query() reqVO: JobLogPageReqDto,
    @Res() response: Response,
  ) {
    const list = await this.jobService.getJobLogListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('infra_job_log_status');
    const rows = list.map((log) => toJobLogRespVo(log));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '日志编号', key: 'id', width: 14 },
      { header: '任务编号', key: 'jobId', width: 14 },
      { header: '处理器的名字', key: 'handlerName', width: 24 },
      { header: '处理器的参数', key: 'handlerParam', width: 24 },
      { header: '第几次执行', key: 'executeIndex', width: 12 },
      {
        header: '开始执行时间',
        key: 'beginTime',
        width: 22,
        value: (row) => formatDateTime(row.beginTime),
      },
      {
        header: '结束执行时间',
        key: 'endTime',
        width: 22,
        value: (row) => formatDateTime(row.endTime),
      },
      { header: '执行时长', key: 'duration', width: 12 },
      {
        header: '任务状态',
        key: 'status',
        width: 14,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
      { header: '执行结果', key: 'result', width: 32 },
      {
        header: '创建时间',
        key: 'createTime',
        width: 22,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '定时任务日志.xls', buffer);
  }
}
