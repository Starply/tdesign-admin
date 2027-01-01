import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

/** 实时通道类型，对应芋道 WebSocket 与 SSE 两套推送通道 */
export type RealtimeTransport = 'WEBSOCKET' | 'SSE';

/** 实时会话，WebSocket 与 SSE 各自注册到该注册表，屏蔽底层协议的差异 */
export interface RealtimeSession {
  /** 会话编号，由各通道自行生成，保证全局唯一 */
  id: string;
  transport: RealtimeTransport;
  /** 会话所属用户 */
  userId: bigint;
  /** 用户类型，见 UserTypeEnum */
  userType: number;
  /** 租户编号 */
  tenantId?: bigint;
  /** 客户端编号，WebSocket 重连时用于替换旧连接 */
  clientId?: string | null;
  /** 向会话写入一条消息，由各通道自行完成协议编码 */
  send: (type: string, content: string) => void;
  /** 关闭会话，由各通道自行清理底层资源 */
  close?: (reason: string) => void;
}

/** 广播条件 */
export interface RealtimeBroadcastOptions {
  /** 只推送给指定通道；为空时广播全部通道 */
  transport?: RealtimeTransport;
  /** 只推送给指定用户类型；为空时不限制 */
  userType?: number;
  /** 只推送给指定用户；为空时推送给全部在线会话 */
  userId?: bigint;
  /** 只推送给指定租户；为空时不限制 */
  tenantId?: bigint;
}

/**
 * 实时会话注册表，对应芋道 WebSocketSessionManager 与 SSE 会话管理。
 * 只维护会话与消息编码之上的一层广播能力，具体协议细节由 WebSocketService / SseService 负责。
 */
@Injectable()
export class RealtimeService implements OnModuleDestroy {
  private readonly logger = new Logger(RealtimeService.name);
  private readonly sessions = new Map<string, RealtimeSession>();

  /** 注册会话；同一编号重复注册时覆盖 */
  register(session: RealtimeSession): void {
    this.sessions.set(session.id, session);
  }

  /** 注销会话 */
  unregister(id: string): void {
    this.sessions.delete(id);
  }

  /** 按客户端编号关闭同用户的旧会话，模拟 WebSocket 重连替换 */
  closeByClientId(userId: bigint, userType: number, clientId: string): void {
    for (const session of [...this.sessions.values()]) {
      if (
        session.clientId === clientId &&
        session.userId === userId &&
        session.userType === userType
      ) {
        session.close?.('客户端重连');
        this.sessions.delete(session.id);
      }
    }
  }

  /** 统计在线会话数量 */
  count(transport?: RealtimeTransport): number {
    if (!transport) {
      return this.sessions.size;
    }
    let total = 0;
    for (const session of this.sessions.values()) {
      if (session.transport === transport) {
        total += 1;
      }
    }
    return total;
  }

  /** 广播消息，返回实际投递的会话数量 */
  broadcast(type: string, content: string, options: RealtimeBroadcastOptions = {}): number {
    let delivered = 0;
    for (const session of this.sessions.values()) {
      if (!this.matches(session, options)) {
        continue;
      }
      this.deliver(session, type, content);
      delivered += 1;
    }
    return delivered;
  }

  /** 向指定用户广播消息，返回实际投递的会话数量 */
  sendToUser(
    userId: bigint,
    userType: number,
    type: string,
    content: string,
    transport?: RealtimeTransport,
  ): number {
    return this.broadcast(type, content, { userId, userType, transport });
  }

  onModuleDestroy(): void {
    for (const session of this.sessions.values()) {
      session.close?.('服务端关闭');
    }
    this.sessions.clear();
  }

  private matches(session: RealtimeSession, options: RealtimeBroadcastOptions): boolean {
    if (options.transport && session.transport !== options.transport) {
      return false;
    }
    if (options.userType !== undefined && session.userType !== options.userType) {
      return false;
    }
    if (options.userId !== undefined && session.userId !== options.userId) {
      return false;
    }
    if (options.tenantId !== undefined && session.tenantId !== options.tenantId) {
      return false;
    }
    return true;
  }

  private deliver(session: RealtimeSession, type: string, content: string): void {
    try {
      session.send(type, content);
    } catch (error) {
      this.logger.warn(
        `[deliver][会话(${session.id}) 推送失败，已移除：${error instanceof Error ? error.message : String(error)}]`,
      );
      this.sessions.delete(session.id);
    }
  }
}
