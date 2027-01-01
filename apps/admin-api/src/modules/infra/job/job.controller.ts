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
import { DictService } from '../../system/dict/dict.service';
import {
  formatDateTime,
  requireIdListParam,
  requireIdParam,
} from '../../system/utils/system.util';
import { toJobRespVo } from '../mappers/infra.mappers';
import { JobPageReqDto, JobSaveReqDto } from './job.dto';
import { JobService } from './job.service';

@ApiTags('管理后台 - 定时任务')
@Controller('infra/job')
export class JobController {
  constructor(
    private readonly jobService: JobService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('infra:job:create')
  @OperateLog('定时任务', '创建定时任务')
  @ApiOperation({ summary: '创建定时任务' })
  createJob(@Body() reqVO: JobSaveReqDto) {
    return this.jobService.createJob(reqVO);
  }

  @Put('update')
  @PreAuthorize('infra:job:update')
  @OperateLog('定时任务', '更新定时任务')
  @ApiOperation({ summary: '更新定时任务' })
  async updateJob(@Body() reqVO: JobSaveReqDto) {
    await this.jobService.updateJob(reqVO);
    return true;
  }

  @Put('update-status')
  @PreAuthorize('infra:job:update')
  @OperateLog('定时任务', '修改定时任务状态')
  @ApiOperation({ summary: '更新定时任务的状态' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  @ApiQuery({ name: 'status', required: true, description: '状态' })
  async updateJobStatus(
    @Query('id') id?: string,
    @Query('status') status?: string,
  ) {
    await this.jobService.updateJobStatus(
      requireIdParam(id, 'id'),
      Number(status),
    );
    return true;
  }

  @Delete('delete')
  @PreAuthorize('infra:job:delete')
  @OperateLog('定时任务', '删除定时任务')
  @ApiOperation({ summary: '删除定时任务' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteJob(@Query('id') id?: string) {
    await this.jobService.deleteJob(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('infra:job:delete')
  @OperateLog('定时任务', '批量删除定时任务')
  @ApiOperation({ summary: '批量删除定时任务' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表' })
  async deleteJobList(@Query('ids') ids?: string | string[]) {
    await this.jobService.deleteJobList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Put('trigger')
  @PreAuthorize('infra:job:trigger')
  @OperateLog('定时任务', '触发定时任务')
  @ApiOperation({ summary: '触发定时任务' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async triggerJob(@Query('id') id?: string) {
    await this.jobService.triggerJob(requireIdParam(id, 'id'));
    return true;
  }

  @Post('sync')
  @HttpCode(200)
  @PreAuthorize('infra:job:create')
  @OperateLog('定时任务', '同步定时任务')
  @ApiOperation({ summary: '同步定时任务' })
  async syncJob() {
    await this.jobService.syncJob();
    return true;
  }

  @Get('get')
  @PreAuthorize('infra:job:query')
  @ApiOperation({ summary: '获得定时任务' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getJob(@Query('id') id?: string) {
    const job = await this.jobService.getJob(requireIdParam(id, 'id'));
    return job ? toJobRespVo(job) : null;
  }

  @Get('page')
  @PreAuthorize('infra:job:query')
  @ApiOperation({ summary: '获得定时任务分页' })
  async getJobPage(@Query() reqVO: JobPageReqDto) {
    const page = await this.jobService.getJobPage(reqVO);
    return new PageResult(page.list.map((job) => toJobRespVo(job)), page.total);
  }

  @Get('get_next_times')
  @PreAuthorize('infra:job:query')
  @ApiOperation({ summary: '获得定时任务的下次执行时间' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  @ApiQuery({ name: 'count', required: false, description: '数量' })
  async getNextTimes(
    @Query('id') id?: string,
    @Query('count') count?: string,
  ) {
    return this.jobService.getNextTimes(
      requireIdParam(id, 'id'),
      count !== undefined ? Number(count) : 5,
    );
  }

  @Get('export-excel')
  @PreAuthorize('infra:job:export')
  @ApiOperation({ summary: '导出定时任务 Excel' })
  async exportJobExcel(@Query() reqVO: JobPageReqDto, @Res() response: Response) {
    const list = await this.jobService.getJobListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('infra_job_status');
    const rows = list.map((job) => toJobRespVo(job));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '任务编号', key: 'id', width: 14 },
      { header: '任务名称', key: 'name', width: 24 },
      {
        header: '任务状态',
        key: 'status',
        width: 14,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
      { header: '处理器的名字', key: 'handlerName', width: 24 },
      { header: '处理器的参数', key: 'handlerParam', width: 24 },
      { header: 'CRON 表达式', key: 'cronExpression', width: 20 },
      { header: '重试次数', key: 'retryCount', width: 12 },
      { header: '重试间隔', key: 'retryInterval', width: 12 },
      { header: '监控超时时间', key: 'monitorTimeout', width: 14 },
      {
        header: '创建时间',
        key: 'createTime',
        width: 22,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '定时任务.xls', buffer);
  }
}
