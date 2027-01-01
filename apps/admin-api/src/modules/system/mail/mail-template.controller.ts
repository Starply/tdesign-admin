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

import { RequestContext } from '../../../common/context/request-context';
import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { PageResult } from '../../../common/pojo/page-result';
import {
  toMailTemplateRespVo,
  toMailTemplateSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import {
  MailTemplatePageReqDto,
  MailTemplateSaveReqDto,
  MailTemplateSendReqDto,
} from './mail-template.dto';
import { MailTemplateService } from './mail-template.service';

@ApiTags('管理后台 - 邮件模版')
@Controller('system/mail-template')
export class MailTemplateController {
  constructor(private readonly mailTemplateService: MailTemplateService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:mail-template:create')
  @OperateLog('邮件模版', '创建邮件模版')
  @ApiOperation({ summary: '创建邮件模版' })
  createMailTemplate(@Body() reqVO: MailTemplateSaveReqDto) {
    return this.mailTemplateService.createMailTemplate(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:mail-template:update')
  @OperateLog('邮件模版', '修改邮件模版')
  @ApiOperation({ summary: '修改邮件模版' })
  async updateMailTemplate(@Body() reqVO: MailTemplateSaveReqDto) {
    await this.mailTemplateService.updateMailTemplate(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:mail-template:delete')
  @OperateLog('邮件模版', '删除邮件模版')
  @ApiOperation({ summary: '删除邮件模版' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteMailTemplate(@Query('id') id?: string) {
    await this.mailTemplateService.deleteMailTemplate(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:mail-template:delete')
  @OperateLog('邮件模版', '批量删除邮件模版')
  @ApiOperation({ summary: '批量删除邮件模版' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteMailTemplateList(@Query('ids') ids?: string | string[]) {
    await this.mailTemplateService.deleteMailTemplateList(
      requireIdListParam(ids, 'ids'),
    );
    return true;
  }

  @Get('get')
  @PreAuthorize('system:mail-template:query')
  @ApiOperation({ summary: '获得邮件模版' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getMailTemplate(@Query('id') id?: string) {
    const template = await this.mailTemplateService.getMailTemplate(
      requireIdParam(id, 'id'),
    );
    return template ? toMailTemplateRespVo(template) : null;
  }

  @Get('page')
  @PreAuthorize('system:mail-template:query')
  @ApiOperation({ summary: '获得邮件模版分页' })
  async getMailTemplatePage(@Query() reqVO: MailTemplatePageReqDto) {
    const page = await this.mailTemplateService.getMailTemplatePage(reqVO);
    return new PageResult(
      page.list.map((template) => toMailTemplateRespVo(template)),
      page.total,
    );
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得邮件模版精简列表（仅开启）' })
  async getSimpleMailTemplateList() {
    const list = await this.mailTemplateService.getMailTemplateListByStatus(
      CommonStatusEnum.ENABLE,
    );
    return list.map((template) => toMailTemplateSimpleRespVo(template));
  }

  @Post('send-mail')
  @HttpCode(200)
  @PreAuthorize('system:mail-template:send-mail')
  @OperateLog('邮件模版', '发送邮件')
  @ApiOperation({ summary: '发送邮件' })
  async sendMail(@Body() reqVO: MailTemplateSendReqDto) {
    const userId = RequestContext.getLoginUserId();
    if (userId === undefined) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    return this.mailTemplateService.sendMail(userId, reqVO);
  }
}
