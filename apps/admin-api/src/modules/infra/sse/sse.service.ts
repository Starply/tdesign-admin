import type { Response } from 'express';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

import type { LoginUser } from '../../../common/context/request-context';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { RealtimeService } from '../../../framework/realtime/realtime.service';

/** SSE 会话 */
interface SseSession {
  id: string;
  response: Response;
  userId: bigint;
  userType: number;
  tenantId?: bigint;
  heartbeatTimer: NodeJS.Timeout | null;
}

/**
 * SSE 服务，对应芋道 SseEmitterManager：
 * 维护 EventSource 会话、按配置下发心跳与 retry，并复用实时会话注册表完成推送。
 */
@Injectable()
export class SseService implements OnModuleDestroy {
  private readonly logger = new Logger(SseService.name);
  private readonly sessions = new Map<string, SseSession>();
  private sessionSeq = 0;

  constructor(
    private readonly config: AppConfigService,
    private readonly realtime: RealtimeService,
  ) {}

  /** 建立 SSE 连接，写入响应头、retry 与首条连接成功消息 */
  connect(loginUser: LoginUser, response: Response): string {
    const { heartbeatInterval, retryInterval } = this.config.sse;
    response.status(200);
    response.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    // 关闭 Nginx 等反向代理的缓冲，保证消息实时下发
    response.setHeader('X-Accel-Buffering', 'no');
    response.flushHeaders();
    response.write(`retry: ${retryInterval}\n\n`);

    this.sessionSeq += 1;
    const session: SseSession = {
      id: `sse-${this.sessionSeq}`,
      response,
      userId: loginUser.id,
      userType: loginUser.userType,
      tenantId: loginUser.tenantId,
      heartbeatTimer: null,
    };
    this.sessions.set(session.id, session);
    this.realtime.register({
      id: session.id,
      transport: 'SSE',
      userId: session.userId,
      userType: session.userType,
      tenantId: session.tenantId,
      send: (type, content) => this.write(session, type, content),
      close: (reason) => this.close(session, reason),
    });
    // 定时下发心跳，避免连接被网关或浏览器判定为空闲
    session.heartbeatTimer = setInterval(() => {
      this.write(session, 'heartbeat', JSON.stringify({ time: Date.now() }));
    }, heartbeatInterval);
    // 客户端主动断开时清理会话与心跳定时器
    response.on('close', () => this.destroy(session.id));
    response.on('error', () => this.destroy(session.id));

    this.write(session, 'connect-success', JSON.stringify({ sessionId: session.id }));
    this.logger.log(
      `[connect][用户(${session.userId}) 建立 SSE 连接，当前在线 ${this.sessions.size} 个会话]`,
    );
    return session.id;
  }

  /** 当前 SSE 在线会话数量 */
  count(): number {
    return this.sessions.size;
  }

  onModuleDestroy(): void {
    for (const session of [...this.sessions.values()]) {
      this.close(session, '服务端关闭');
    }
    this.sessions.clear();
  }

  /** 按 SSE 协议写出一条消息，通道异常时移除会话 */
  private write(session: SseSession, type: string, content: string): void {
    if (session.response.writableEnded || session.response.destroyed) {
      this.destroy(session.id);
      return;
    }
    try {
      session.response.write(`data: ${JSON.stringify({ type, content })}\n\n`);
    } catch (error) {
      this.logger.warn(
        `[write][SSE 会话(${session.id}) 写入失败：${error instanceof Error ? error.message : String(error)}]`,
      );
      this.destroy(session.id);
    }
  }

  /** 关闭会话并释放资源 */
  private close(session: SseSession, reason: string): void {
    this.clearHeartbeat(session);
    if (!session.response.writableEnded && !session.response.destroyed) {
      try {
        session.response.write(`event: close\ndata: ${reason}\n\n`);
        session.response.end();
      } catch {
        // 连接已由客户端断开，忽略写入异常
      }
    }
    this.sessions.delete(session.id);
    this.realtime.unregister(session.id);
  }

  /** 客户端断开后的清理入口 */
  private destroy(id: string): void {
    const session = this.sessions.get(id);
    if (!session) {
      return;
    }
    this.clearHeartbeat(session);
    this.sessions.delete(id);
    this.realtime.unregister(id);
    this.logger.log(`[destroy][SSE 会话(${id}) 已清理，当前在线 ${this.sessions.size} 个会话]`);
  }

  private clearHeartbeat(session: SseSession): void {
    if (session.heartbeatTimer) {
      clearInterval(session.heartbeatTimer);
      session.heartbeatTimer = null;
    }
  }
}
