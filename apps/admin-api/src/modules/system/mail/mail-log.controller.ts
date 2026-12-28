import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import { toMailLogRespVo } from '../mappers/system.mappers';
import { requireIdParam } from '../utils/system.util';
import { MailLogPageReqDto } from './mail-log.dto';
import { MailLogService } from './mail-log.service';

@ApiTags('管理后台 - 邮件日志')
@Controller('system/mail-log')
export class MailLogController {
  constructor(private readonly mailLogService: MailLogService) {}

  @Get('page')
  @PreAuthorize('system:mail-log:query')
  @ApiOperation({ summary: '获得邮件日志分页' })
  async getMailLogPage(@Query() reqVO: MailLogPageReqDto) {
    const page = await this.mailLogService.getMailLogPage(reqVO);
    return new PageResult(
      page.list.map((log) => toMailLogRespVo(log)),
      page.total,
    );
  }

  @Get('get')
  @PreAuthorize('system:mail-log:query')
  @ApiOperation({ summary: '获得邮件日志' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getMailLog(@Query('id') id?: string) {
    const log = await this.mailLogService.getMailLog(requireIdParam(id, 'id'));
    return log ? toMailLogRespVo(log) : null;
  }
}
