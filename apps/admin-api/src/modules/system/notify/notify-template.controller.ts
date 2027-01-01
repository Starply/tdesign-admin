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
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PageResult } from '../../../common/pojo/page-result';
import {
  toNotifyTemplateRespVo,
  toNotifyTemplateSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import {
  NotifyTemplatePageReqDto,
  NotifyTemplateSaveReqDto,
  NotifyTemplateSendReqDto,
} from './notify-template.dto';
import { NotifyTemplateService } from './notify-template.service';

@ApiTags('管理后台 - 站内信模版')
@Controller('system/notify-template')
export class NotifyTemplateController {
  constructor(private readonly notifyTemplateService: NotifyTemplateService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:notify-template:create')
  @OperateLog('站内信模版', '创建站内信模版')
  @ApiOperation({ summary: '创建站内信模版' })
  createNotifyTemplate(@Body() reqVO: NotifyTemplateSaveReqDto) {
    return this.notifyTemplateService.createNotifyTemplate(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:notify-template:update')
  @OperateLog('站内信模版', '更新站内信模版')
  @ApiOperation({ summary: '更新站内信模版' })
  async updateNotifyTemplate(@Body() reqVO: NotifyTemplateSaveReqDto) {
    await this.notifyTemplateService.updateNotifyTemplate(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:notify-template:delete')
  @OperateLog('站内信模版', '删除站内信模版')
  @ApiOperation({ summary: '删除站内信模版' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteNotifyTemplate(@Query('id') id?: string) {
    await this.notifyTemplateService.deleteNotifyTemplate(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:notify-template:delete')
  @OperateLog('站内信模版', '批量删除站内信模版')
  @ApiOperation({ summary: '批量删除站内信模版' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteNotifyTemplateList(@Query('ids') ids?: string | string[]) {
    await this.notifyTemplateService.deleteNotifyTemplateList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:notify-template:query')
  @ApiOperation({ summary: '获得站内信模版' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getNotifyTemplate(@Query('id') id?: string) {
    const template = await this.notifyTemplateService.getNotifyTemplate(
      requireIdParam(id, 'id'),
    );
    return template ? toNotifyTemplateRespVo(template) : null;
  }

  @Get('page')
  @PreAuthorize('system:notify-template:query')
  @ApiOperation({ summary: '获得站内信模版分页' })
  async getNotifyTemplatePage(@Query() reqVO: NotifyTemplatePageReqDto) {
    const page = await this.notifyTemplateService.getNotifyTemplatePage(reqVO);
    return new PageResult(
      page.list.map((template) => toNotifyTemplateRespVo(template)),
      page.total,
    );
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得站内信模版精简列表（仅开启）' })
  async getSimpleNotifyTemplateList() {
    const list = await this.notifyTemplateService.getNotifyTemplateListByStatus(
      CommonStatusEnum.ENABLE,
    );
    return list.map((template) => toNotifyTemplateSimpleRespVo(template));
  }

  @Post('send-notify')
  @HttpCode(200)
  @PreAuthorize('system:notify-template:send-notify')
  @OperateLog('站内信模版', '发送站内信')
  @ApiOperation({ summary: '发送站内信' })
  sendNotify(@Body() reqVO: NotifyTemplateSendReqDto) {
    return this.notifyTemplateService.sendNotify(reqVO);
  }
}
