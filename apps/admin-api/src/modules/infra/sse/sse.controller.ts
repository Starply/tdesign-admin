import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';

/** SSE 演示消息发送请求，对应芋道 SseDemoSendReqVO */
export class SseDemoSendReqDto {
  /** 接收用户编号；为空时广播给全部管理员 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  toUserId?: number;

  /** 消息文本 */
  @IsOptional()
  @IsString()
  text?: string;
}

@ApiTags('管理后台 - SSE')
@Controller('infra/sse')
export class SseController {
  @Get('get-config')
  @ApiOperation({ summary: '获得 SSE 配置' })
  getSseConfig() {
    // 对齐 Java 默认配置：SSE 默认关闭、WebSocket 默认开启
    return {
      sseEnabled: false,
      ssePath: null,
      sseHeartbeatInterval: null,
      sseRetryInterval: null,
      websocketEnabled: true,
    };
  }

  @Post('send-demo')
  @HttpCode(200)
  @PreAuthorize('infra:sse:send')
  @ApiOperation({ summary: '发送 SSE 演示消息' })
  sendDemoMessage(@Body() _reqVO: SseDemoSendReqDto) {
    throw exception0(
      GlobalErrorCodeConstants.NOT_IMPLEMENTED.code,
      'SSE 未开启，请配置 yudao.sse.enable=true',
    );
  }
}
