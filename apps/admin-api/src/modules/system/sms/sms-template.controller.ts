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
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DictService } from '../dict/dict.service';
import {
  toSmsTemplateRespVo,
  toSmsTemplateSimpleRespVo,
} from '../mappers/system.mappers';
import { formatDateTime, requireIdListParam, requireIdParam } from '../utils/system.util';
import {
  SmsTemplatePageReqDto,
  SmsTemplateSaveReqDto,
  SmsTemplateSendReqDto,
} from './sms-template.dto';
import { SmsTemplateService } from './sms-template.service';

@ApiTags('管理后台 - 短信模板')
@Controller('system/sms-template')
export class SmsTemplateController {
  constructor(
    private readonly smsTemplateService: SmsTemplateService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:sms-template:create')
  @OperateLog('短信模板', '创建短信模板')
  @ApiOperation({ summary: '创建短信模板' })
  createSmsTemplate(@Body() reqVO: SmsTemplateSaveReqDto) {
    return this.smsTemplateService.createSmsTemplate(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:sms-template:update')
  @OperateLog('短信模板', '更新短信模板')
  @ApiOperation({ summary: '更新短信模板' })
  async updateSmsTemplate(@Body() reqVO: SmsTemplateSaveReqDto) {
    await this.smsTemplateService.updateSmsTemplate(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:sms-template:delete')
  @OperateLog('短信模板', '删除短信模板')
  @ApiOperation({ summary: '删除短信模板' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteSmsTemplate(@Query('id') id?: string) {
    await this.smsTemplateService.deleteSmsTemplate(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:sms-template:delete')
  @OperateLog('短信模板', '批量删除短信模板')
  @ApiOperation({ summary: '批量删除短信模板' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteSmsTemplateList(@Query('ids') ids?: string | string[]) {
    await this.smsTemplateService.deleteSmsTemplateList(
      requireIdListParam(ids, 'ids'),
    );
    return true;
  }

  @Get('get')
  @PreAuthorize('system:sms-template:query')
  @ApiOperation({ summary: '获得短信模板' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getSmsTemplate(@Query('id') id?: string) {
    const template = await this.smsTemplateService.getSmsTemplate(
      requireIdParam(id, 'id'),
    );
    return template ? toSmsTemplateRespVo(template) : null;
  }

  @Get('page')
  @PreAuthorize('system:sms-template:query')
  @ApiOperation({ summary: '获得短信模板分页' })
  async getSmsTemplatePage(@Query() reqVO: SmsTemplatePageReqDto) {
    const page = await this.smsTemplateService.getSmsTemplatePage(reqVO);
    return new PageResult(
      page.list.map((template) => toSmsTemplateRespVo(template)),
      page.total,
    );
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得短信模板精简列表（仅开启）' })
  async getSimpleSmsTemplateList() {
    const list = await this.smsTemplateService.getSmsTemplateListByStatus(
      CommonStatusEnum.ENABLE,
    );
    return list.map((template) => toSmsTemplateSimpleRespVo(template));
  }

  @Get('export-excel')
  @PreAuthorize('system:sms-template:export')
  @ApiOperation({ summary: '导出短信模板 Excel' })
  async exportSmsTemplateExcel(
    @Query() reqVO: SmsTemplatePageReqDto,
    @Res() response: Response,
  ) {
    const list = await this.smsTemplateService.getSmsTemplateListByFilters(reqVO);
    const [typeLabels, statusLabels, channelLabels] = await Promise.all([
      this.dictService.getDictLabelMap('system_sms_template_type'),
      this.dictService.getDictLabelMap('common_status'),
      this.dictService.getDictLabelMap('system_sms_channel_code'),
    ]);
    const rows = list.map((template) => toSmsTemplateRespVo(template));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '编号', key: 'id', width: 12 },
      {
        header: '短信签名',
        key: 'type',
        width: 12,
        value: (row) => typeLabels.get(String(row.type)) ?? String(row.type),
      },
      {
        header: '开启状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
      { header: '模板编码', key: 'code', width: 20 },
      { header: '模板名称', key: 'name', width: 20 },
      { header: '模板内容', key: 'content', width: 32 },
      { header: '备注', key: 'remark', width: 20 },
      { header: '短信 API 的模板编号', key: 'apiTemplateId', width: 20 },
      { header: '短信渠道编号', key: 'channelId', width: 14 },
      {
        header: '短信渠道编码',
        key: 'channelCode',
        width: 18,
        value: (row) => channelLabels.get(String(row.channelCode)) ?? String(row.channelCode),
      },
      {
        header: '创建时间',
        key: 'createTime',
        width: 20,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '短信模板.xls', buffer);
  }

  @Post('send-sms')
  @HttpCode(200)
  @PreAuthorize('system:sms-template:send-sms')
  @OperateLog('短信模板', '发送短信')
  @ApiOperation({ summary: '发送短信' })
  sendSms(@Body() reqVO: SmsTemplateSendReqDto) {
    return this.smsTemplateService.sendSms(reqVO);
  }
}
