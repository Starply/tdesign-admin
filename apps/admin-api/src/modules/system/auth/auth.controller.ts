import { Body, Controller, Get, HttpCode, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';

import { PermitAll } from '../../../common/decorator/permit-all.decorator';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { TokenService } from '../../../framework/security/token.service';
import { AuthService } from './auth.service';
import {
  AuthLoginReqDto,
  AuthQrcodeConfirmReqDto,
  AuthQrcodePollReqDto,
  AuthRegisterReqDto,
  AuthResetPasswordReqDto,
  AuthSmsLoginReqDto,
  AuthSmsSendReqDto,
  AuthSocialLoginReqDto,
} from './dto/auth.dto';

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

  @Post('register')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '用户注册' })
  register(@Body() reqVO: AuthRegisterReqDto) {
    return this.authService.register(reqVO);
  }

  @Post('sms-login')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '短信验证码登录' })
  smsLogin(@Body() reqVO: AuthSmsLoginReqDto) {
    return this.authService.smsLogin(reqVO);
  }

  @Post('send-sms-code')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '发送手机验证码' })
  sendSmsCode(@Body() reqVO: AuthSmsSendReqDto) {
    return this.authService.sendSmsCode(reqVO);
  }

  @Post('reset-password')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '重置密码' })
  resetPassword(@Body() reqVO: AuthResetPasswordReqDto) {
    return this.authService.resetPassword(reqVO);
  }

  @Get('social-auth-redirect')
  @PermitAll()
  @ApiOperation({ summary: '社交授权的跳转地址' })
  socialAuthRedirect(@Query('type') type?: string, @Query('redirectUri') redirectUri?: string) {
    if (!type || !redirectUri) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'type' 或 'redirectUri'",
      );
    }
    const socialType = Number(type);
    if (!Number.isInteger(socialType)) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数类型不匹配:'type'",
      );
    }
    return this.authService.socialAuthRedirect(socialType, redirectUri);
  }

  @Post('social-login')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '社交快捷登录，使用 code 授权码' })
  socialLogin(@Body() reqVO: AuthSocialLoginReqDto) {
    return this.authService.socialLogin(reqVO);
  }

  @Post('create-qrcode')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '创建扫码登录二维码' })
  createQrcode() {
    return this.authService.createQrcode();
  }

  @Post('confirm-qrcode')
  @HttpCode(200)
  @ApiOperation({ summary: '确认扫码登录' })
  confirmQrcode(@Body() reqVO: AuthQrcodeConfirmReqDto) {
    return this.authService.confirmQrcode(reqVO);
  }

  @Post('qrcode-login')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '扫码登录轮询' })
  qrcodeLogin(@Body() reqVO: AuthQrcodePollReqDto) {
    return this.authService.qrcodeLogin(reqVO);
  }
}
