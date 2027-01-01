import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  toSmsChannelRespVo,
  toSmsChannelSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { SmsChannelPageReqDto, SmsChannelSaveReqDto } from './sms-channel.dto';
import { SmsChannelService } from './sms-channel.service';

@ApiTags('管理后台 - 短信渠道')
@Controller('system/sms-channel')
export class SmsChannelController {
  constructor(private readonly smsChannelService: SmsChannelService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:sms-channel:create')
  @OperateLog('短信渠道', '创建短信渠道')
  @ApiOperation({ summary: '创建短信渠道' })
  createSmsChannel(@Body() reqVO: SmsChannelSaveReqDto) {
    return this.smsChannelService.createSmsChannel(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:sms-channel:update')
  @OperateLog('短信渠道', '更新短信渠道')
  @ApiOperation({ summary: '更新短信渠道' })
  async updateSmsChannel(@Body() reqVO: SmsChannelSaveReqDto) {
    await this.smsChannelService.updateSmsChannel(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:sms-channel:delete')
  @OperateLog('短信渠道', '删除短信渠道')
  @ApiOperation({ summary: '删除短信渠道' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteSmsChannel(@Query('id') id?: string) {
    await this.smsChannelService.deleteSmsChannel(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:sms-channel:delete')
  @OperateLog('短信渠道', '批量删除短信渠道')
  @ApiOperation({ summary: '批量删除短信渠道' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteSmsChannelList(@Query('ids') ids?: string | string[]) {
    await this.smsChannelService.deleteSmsChannelList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:sms-channel:query')
  @ApiOperation({ summary: '获得短信渠道' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getSmsChannel(@Query('id') id?: string) {
    const channel = await this.smsChannelService.getSmsChannel(
      requireIdParam(id, 'id'),
    );
    return channel ? toSmsChannelRespVo(channel) : null;
  }

  @Get('page')
  @PreAuthorize('system:sms-channel:query')
  @ApiOperation({ summary: '获得短信渠道分页' })
  async getSmsChannelPage(@Query() reqVO: SmsChannelPageReqDto) {
    const page = await this.smsChannelService.getSmsChannelPage(reqVO);
    return new PageResult(
      page.list.map((channel) => toSmsChannelRespVo(channel)),
      page.total,
    );
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得短信渠道精简列表（包含禁用）' })
  async getSimpleSmsChannelList() {
    const list = await this.smsChannelService.getSmsChannelList();
    return list.map((channel) => toSmsChannelSimpleRespVo(channel));
  }
}
