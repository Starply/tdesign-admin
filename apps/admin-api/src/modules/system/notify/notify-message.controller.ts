import { Controller, Get, HttpCode, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { RequestContext } from '../../../common/context/request-context';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { toNotifyMessageRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import {
  NotifyMessageMyPageReqDto,
  NotifyMessagePageReqDto,
} from './notify-message.dto';
import { NotifyMessageService } from './notify-message.service';

@ApiTags('管理后台 - 我的站内信')
@Controller('system/notify-message')
export class NotifyMessageController {
  constructor(private readonly notifyMessageService: NotifyMessageService) {}

  @Get('get')
  @PreAuthorize('system:notify-message:query')
  @ApiOperation({ summary: '获得站内信' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getNotifyMessage(@Query('id') id?: string) {
    const message = await this.notifyMessageService.getNotifyMessage(
      requireIdParam(id, 'id'),
    );
    return message ? toNotifyMessageRespVo(message) : null;
  }

  @Get('page')
  @PreAuthorize('system:notify-message:query')
  @ApiOperation({ summary: '获得站内信分页' })
  async getNotifyMessagePage(@Query() reqVO: NotifyMessagePageReqDto) {
    const page = await this.notifyMessageService.getNotifyMessagePage(reqVO);
    return new PageResult(
      page.list.map((message) => toNotifyMessageRespVo(message)),
      page.total,
    );
  }

  @Get('my-page')
  @ApiOperation({ summary: '获得我的站内信分页' })
  async getMyNotifyMessagePage(@Query() reqVO: NotifyMessageMyPageReqDto) {
    const page = await this.notifyMessageService.getMyNotifyMessagePage(
      reqVO,
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
    );
    return new PageResult(
      page.list.map((message) => toNotifyMessageRespVo(message)),
      page.total,
    );
  }

  @Put('update-read')
  @HttpCode(200)
  @ApiOperation({ summary: '标记站内信为已读' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async updateNotifyMessageRead(@Query('ids') ids?: string | string[]) {
    await this.notifyMessageService.updateNotifyMessageRead(
      requireIdListParam(ids, 'ids'),
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
    );
    return true;
  }

  @Put('update-all-read')
  @HttpCode(200)
  @ApiOperation({ summary: '标记所有站内信为已读' })
  async updateAllNotifyMessageRead() {
    await this.notifyMessageService.updateAllNotifyMessageRead(
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
    );
    return true;
  }

  @Get('get-unread-list')
  @ApiOperation({ summary: '获取当前用户的最新未读站内信列表，默认 10 条' })
  @ApiQuery({ name: 'size', required: false, description: '数量，默认 10' })
  async getUnreadNotifyMessageList(@Query('size') size?: string) {
    let limit = 10;
    if (size !== undefined && size !== '') {
      const parsed = Number(size);
      if (!Number.isInteger(parsed)) {
        throw exception0(
          GlobalErrorCodeConstants.BAD_REQUEST.code,
          '请求参数类型不匹配:size',
        );
      }
      limit = parsed;
    }
    const list = await this.notifyMessageService.getUnreadNotifyMessageList(
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
      limit,
    );
    return list.map((message) => toNotifyMessageRespVo(message));
  }

  @Get('get-unread-count')
  @ApiOperation({ summary: '获得当前用户的未读站内信数量' })
  getUnreadNotifyMessageCount() {
    return this.notifyMessageService.getUnreadNotifyMessageCount(
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
    );
  }

  private getLoginUserId(): bigint {
    const userId = RequestContext.getLoginUserId();
    if (userId === undefined) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    return userId;
  }
}
