import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { RequestContext } from '../../../common/context/request-context';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { PageResult } from '../../../common/pojo/page-result';
import {
  toSocialUserRespVo,
  toSocialUserSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdParam } from '../utils/system.util';
import {
  SocialUserBindReqDto,
  SocialUserPageReqDto,
  SocialUserUnbindReqDto,
} from './social-user.dto';
import { SocialUserService } from './social-user.service';

@ApiTags('管理后台 - 社交用户')
@Controller('system/social-user')
export class SocialUserController {
  constructor(private readonly socialUserService: SocialUserService) {}

  @Post('bind')
  @HttpCode(200)
  @ApiOperation({ summary: '社交绑定，使用 code 授权码' })
  async socialBind(@Body() reqVO: SocialUserBindReqDto) {
    await this.socialUserService.bindSocialUser(
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
      reqVO.type,
      reqVO.code,
      reqVO.state,
    );
    return true;
  }

  @Delete('unbind')
  @ApiOperation({ summary: '取消社交绑定' })
  async socialUnbind(@Body() reqVO: SocialUserUnbindReqDto) {
    await this.socialUserService.unbindSocialUser(
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
      reqVO.type,
      reqVO.openid,
    );
    return true;
  }

  @Get('get-bind-list')
  @ApiOperation({ summary: '获得绑定社交用户列表' })
  async getBindSocialUserList() {
    const list = await this.socialUserService.getSocialUserList(
      this.getLoginUserId(),
      UserTypeEnum.ADMIN,
    );
    return list.map((socialUser) => toSocialUserSimpleRespVo(socialUser));
  }

  @Get('get')
  @PreAuthorize('system:social-user:query')
  @ApiOperation({ summary: '获得社交用户' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getSocialUser(@Query('id') id?: string) {
    const socialUser = await this.socialUserService.getSocialUser(
      requireIdParam(id, 'id'),
    );
    return socialUser ? toSocialUserRespVo(socialUser) : null;
  }

  @Get('page')
  @PreAuthorize('system:social-user:query')
  @ApiOperation({ summary: '获得社交用户分页' })
  async getSocialUserPage(@Query() reqVO: SocialUserPageReqDto) {
    const page = await this.socialUserService.getSocialUserPage(reqVO);
    return new PageResult(
      page.list.map((socialUser) => toSocialUserRespVo(socialUser)),
      page.total,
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
