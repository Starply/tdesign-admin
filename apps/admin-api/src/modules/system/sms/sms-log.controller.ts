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
import { toSmsLogRespVo } from '../mappers/system.mappers';
import { formatDateTime, requireIdParam } from '../utils/system.util';
import { SmsLogPageReqDto } from './sms-log.dto';
import { SmsLogService } from './sms-log.service';

@ApiTags('管理后台 - 短信日志')
@Controller('system/sms-log')
export class SmsLogController {
  constructor(
    private readonly smsLogService: SmsLogService,
    private readonly dictService: DictService,
  ) {}

  @Get('page')
  @PreAuthorize('system:sms-log:query')
  @ApiOperation({ summary: '获得短信日志分页' })
  async getSmsLogPage(@Query() reqVO: SmsLogPageReqDto) {
    const page = await this.smsLogService.getSmsLogPage(reqVO);
    return new PageResult(
      page.list.map((log) => toSmsLogRespVo(log)),
      page.total,
    );
  }

  @Get('get')
  @PreAuthorize('system:sms-log:query')
  @ApiOperation({ summary: '获得短信日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getSmsLog(@Query('id') id?: string) {
    const log = await this.smsLogService.getSmsLog(requireIdParam(id, 'id'));
    return log ? toSmsLogRespVo(log) : null;
  }

  @Get('export-excel')
  @PreAuthorize('system:sms-log:export')
  @ApiOperation({ summary: '导出短信日志 Excel' })
  async exportSmsLogExcel(@Query() reqVO: SmsLogPageReqDto, @Res() response: Response) {
    const list = await this.smsLogService.getSmsLogListByFilters(reqVO);
    const [typeLabels, userTypeLabels, sendStatusLabels, receiveStatusLabels] =
      await Promise.all([
        this.dictService.getDictLabelMap('system_sms_template_type'),
        this.dictService.getDictLabelMap('user_type'),
        this.dictService.getDictLabelMap('system_sms_send_status'),
        this.dictService.getDictLabelMap('system_sms_receive_status'),
      ]);
    const rows = list.map((log) => toSmsLogRespVo(log));
    type Row = (typeof rows)[number];
    const dictText = (labels: Map<string, string>, value: unknown) =>
      value === null || value === undefined
        ? ''
        : labels.get(String(value)) ?? String(value);
    const columns: ExcelColumn<Row>[] = [
      { header: '编号', key: 'id', width: 12 },
      { header: '短信渠道编号', key: 'channelId', width: 14 },
      { header: '短信渠道编码', key: 'channelCode', width: 16 },
      { header: '模板编号', key: 'templateId', width: 14 },
      { header: '模板编码', key: 'templateCode', width: 18 },
      {
        header: '短信类型',
        key: 'templateType',
        width: 12,
        value: (row) => dictText(typeLabels, row.templateType),
      },
      { header: '短信内容', key: 'templateContent', width: 32 },
      {
        header: '短信参数',
        key: 'templateParams',
        width: 24,
        value: (row) => (row.templateParams ? JSON.stringify(row.templateParams) : ''),
      },
      { header: '短信 API 的模板编号', key: 'apiTemplateId', width: 20 },
      { header: '手机号', key: 'mobile', width: 14 },
      { header: '用户编号', key: 'userId', width: 12 },
      {
        header: '用户类型',
        key: 'userType',
        width: 12,
        value: (row) => dictText(userTypeLabels, row.userType),
      },
      {
        header: '发送状态',
        key: 'sendStatus',
        width: 12,
        value: (row) => dictText(sendStatusLabels, row.sendStatus),
      },
      {
        header: '发送时间',
        key: 'sendTime',
        width: 20,
        value: (row) => formatDateTime(row.sendTime),
      },
      { header: '短信 API 发送结果的编码', key: 'apiSendCode', width: 18 },
      { header: '短信 API 发送失败的提示', key: 'apiSendMsg', width: 24 },
      { header: '短信 API 发送返回的唯一请求 ID', key: 'apiRequestId', width: 24 },
      { header: '短信 API 发送返回的序号', key: 'apiSerialNo', width: 20 },
      {
        header: '接收状态',
        key: 'receiveStatus',
        width: 12,
        value: (row) => dictText(receiveStatusLabels, row.receiveStatus),
      },
      {
        header: '接收时间',
        key: 'receiveTime',
        width: 20,
        value: (row) => formatDateTime(row.receiveTime),
      },
      { header: 'API 接收结果的编码', key: 'apiReceiveCode', width: 18 },
      { header: 'API 接收结果的说明', key: 'apiReceiveMsg', width: 24 },
      {
        header: '创建时间',
        key: 'createTime',
        width: 20,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '短信日志.xls', buffer);
  }
}
