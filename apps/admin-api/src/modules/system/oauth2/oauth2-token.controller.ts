import { Controller, Delete, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';

import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { LoginLogTypeEnum } from '../enums/system.enums';
import { toOAuth2AccessTokenRespVo } from '../mappers/system.mappers';

@ApiTags('管理后台 - OAuth2.0 令牌')
@Controller('system/oauth2-token')
export class OAuth2TokenController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  @Get('page')
  @PreAuthorize('system:oauth2-token:page')
  @ApiOperation({ summary: '获得访问令牌分页（只返回有效期内的）' })
  @ApiQuery({ name: 'userId', required: false, description: '用户编号' })
  @ApiQuery({ name: 'userType', required: false, description: '用户类型' })
  @ApiQuery({ name: 'clientId', required: false, description: '客户端编号，模糊匹配' })
  async getAccessTokenPage(
    @Query('pageNo') pageNo?: string,
    @Query('pageSize') pageSize?: string,
    @Query('userId') userId?: string,
    @Query('userType') userType?: string,
    @Query('clientId') clientId?: string,
  ) {
    const page = Number(pageNo ?? 1) || 1;
    const size = Number(pageSize ?? 10) || 10;
    const where: Prisma.system_oauth2_access_tokenWhereInput = {
      expires_time: { gt: new Date() },
    };
    if (userId) {
      where.user_id = BigInt(userId);
    }
    if (userType) {
      where.user_type = Number(userType);
    }
    if (clientId) {
      where.client_id = { contains: clientId };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_oauth2_access_token.count({ where }),
      this.prisma.client.system_oauth2_access_token.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * size,
        take: size,
      }),
    ]);
    return new PageResult(
      list.map((token) => toOAuth2AccessTokenRespVo(token)),
      total,
    );
  }

  @Delete('delete')
  @PreAuthorize('system:oauth2-token:delete')
  @ApiOperation({ summary: '删除访问令牌' })
  @ApiQuery({ name: 'accessToken', required: true, description: '访问令牌' })
  async deleteAccessToken(@Query('accessToken') accessToken?: string) {
    if (!accessToken) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'accessToken'",
      );
    }
    await this.authService.logout(accessToken, LoginLogTypeEnum.LOGOUT_DELETE);
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:oauth2-token:delete')
  @ApiOperation({ summary: '批量删除访问令牌' })
  @ApiQuery({ name: 'accessTokens', required: true, description: '访问令牌列表，逗号分隔' })
  async deleteAccessTokenList(@Query('accessTokens') accessTokens?: string | string[]) {
    if (!accessTokens) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'accessTokens'",
      );
    }
    const tokens = (Array.isArray(accessTokens) ? accessTokens : [accessTokens])
      .flatMap((item) => item.split(','))
      .map((item) => item.trim())
      .filter(Boolean);
    for (const token of tokens) {
      await this.authService.logout(token, LoginLogTypeEnum.LOGOUT_DELETE);
    }
    return true;
  }
}
