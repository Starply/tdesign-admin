import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';
import type { Response } from 'express';

import { RequestContext } from '../../../common/context/request-context';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { RealtimeService } from '../../../framework/realtime/realtime.service';
import { SseService } from './sse.service';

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
  constructor(
    private readonly config: AppConfigService,
    private readonly sseService: SseService,
    private readonly realtime: RealtimeService,
  ) {}

  @Get('get-config')
  @ApiOperation({ summary: '获得 SSE 配置' })
  getSseConfig() {
    const { enable, path, heartbeatInterval, retryInterval } = this.config.sse;
    return {
      sseEnabled: enable,
      ssePath: enable ? path : null,
      sseHeartbeatInterval: enable ? heartbeatInterval : null,
      sseRetryInterval: enable ? retryInterval : null,
      websocketEnabled: this.config.websocketEnabled,
      // 在线会话数量，便于页面确认连接与清理是否生效
      sseSessionCount: this.sseService.count(),
    };
  }

  @Get('connect')
  @ApiProduces('text/event-stream')
  @ApiOperation({ summary: '建立 SSE 连接（token 通过查询参数传递）' })
  connect(@Res() response: Response): void {
    if (!this.config.sse.enable) {
      throw new ServiceException(
        GlobalErrorCodeConstants.NOT_IMPLEMENTED.code,
        'SSE 未开启，请配置 SSE_ENABLE=true',
      );
    }
    const loginUser = RequestContext.getLoginUser();
    if (!loginUser) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    this.sseService.connect(loginUser, response);
  }

  @Post('send-demo')
  @HttpCode(200)
  @PreAuthorize('infra:sse:send')
  @ApiOperation({ summary: '发送 SSE 演示消息' })
  sendDemoMessage(@Body() reqVO: SseDemoSendReqDto): boolean {
    if (!this.config.sse.enable) {
      throw new ServiceException(
        GlobalErrorCodeConstants.NOT_IMPLEMENTED.code,
        'SSE 未开启，请配置 SSE_ENABLE=true',
      );
    }
    const content = JSON.stringify({
      text: reqVO.text ?? '',
      single: reqVO.toUserId !== undefined && reqVO.toUserId !== null,
      time: Date.now(),
    });
    // 与 WebSocket 演示消息保持同一消息类型，便于前端统一处理
    const delivered = this.realtime.broadcast('demo-message-receive', content, {
      transport: 'SSE',
      userType: UserTypeEnum.ADMIN,
      userId:
        reqVO.toUserId !== undefined && reqVO.toUserId !== null
          ? BigInt(reqVO.toUserId)
          : undefined,
    });
    return delivered > 0;
  }
}
