import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { PermitAll } from '../../../common/decorator/permit-all.decorator';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { TokenService } from '../../../framework/security/token.service';
import { AuthService } from './auth.service';
import { AuthLoginReqDto } from './dto/auth.dto';

@ApiTags('管理后台 - 认证')
@Controller('system/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly tokenService: TokenService,
  ) {}

  @Post('login')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '使用账号密码登录' })
  login(@Body() reqVO: AuthLoginReqDto) {
    return this.authService.login(reqVO);
  }

  @Post('logout')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '登出系统' })
  async logout(@Req() request: Request) {
    const token = this.tokenService.obtainAuthorization(request);
    if (token) {
      await this.authService.logout(token);
    }
    return true;
  }

  @Post('refresh-token')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '刷新令牌' })
  refreshToken(@Query('refreshToken') refreshToken?: string) {
    if (!refreshToken) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'refreshToken'",
      );
    }
    return this.authService.refreshToken(refreshToken);
  }

  @Get('get-permission-info')
  @ApiOperation({ summary: '获取登录用户的权限信息' })
  getPermissionInfo() {
    return this.authService.getPermissionInfo();
  }
}
