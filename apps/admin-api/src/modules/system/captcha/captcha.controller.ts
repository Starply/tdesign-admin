import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { PermitAll } from '../../../common/decorator/permit-all.decorator';
import { TenantIgnore } from '../../../common/decorator/tenant-ignore.decorator';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { CaptchaService } from './captcha.service';
import { CaptchaCheckReqDto } from './captcha.dto';

@ApiTags('管理后台 - 验证码')
@TenantIgnore()
@Controller('system/captcha')
export class CaptchaController {
  constructor(
    private readonly captchaService: CaptchaService,
    private readonly config: AppConfigService,
  ) {}

  @Get('get-config')
  @PermitAll()
  @ApiOperation({ summary: '获得验证码开关，供登录页决定是否渲染滑块' })
  getConfig() {
    return { enable: this.config.captchaEnabled };
  }

  @Get('get')
  @PermitAll()
  @ApiOperation({ summary: '生成滑块验证码' })
  @ApiQuery({ name: 'type', required: false, description: '验证码类型，默认 blockPuzzle' })
  async getCaptcha(@Query('type') type?: string) {
    return this.captchaService.getCaptcha(type);
  }

  @Post('check')
  @HttpCode(200)
  @PermitAll()
  @ApiOperation({ summary: '校验滑块验证码' })
  async checkCaptcha(@Body() reqVO: CaptchaCheckReqDto) {
    return this.captchaService.checkCaptcha(reqVO.token, reqVO.pointJson);
  }
}
