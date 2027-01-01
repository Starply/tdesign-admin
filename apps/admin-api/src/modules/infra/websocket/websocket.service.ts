import { createHash } from 'node:crypto';
import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Duplex } from 'node:stream';

import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

import { RealtimeService } from '../../../framework/realtime/realtime.service';
import { TokenService } from '../../../framework/security/token.service';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

interface WsConnection {
  id: string;
  socket: Duplex;
  buffer: Buffer;
  userId: bigint;
  userType: number;
  tenantId?: bigint;
  clientId: string | null;
  open: boolean;
}

/**
 * Infra WebSocket 服务，对应芋道 /infra/ws 端点。
 * 使用 Node 原生 HTTP upgrade 实现最小 RFC6455 服务端，支持 token 鉴权、ping/pong 与演示消息广播。
 */
@Injectable()
export class WebSocketService implements OnModuleDestroy {
  private readonly logger = new Logger(WebSocketService.name);
  private readonly connections = new Map<string, WsConnection>();
  private attached = false;
  private connectionSeq = 0;

  constructor(
    private readonly tokenService: TokenService,
    private readonly realtime: RealtimeService,
  ) {}

  /** 挂载到 HTTP 服务器的 upgrade 事件 */
  attach(server: HttpServer): void {
    if (this.attached) {
      return;
    }
    this.attached = true;
    server.on('upgrade', (request, socket) => {
      void this.handleUpgrade(request, socket).catch((error) => {
        this.logger.error(
          `[handleUpgrade][WebSocket 升级失败：${error instanceof Error ? error.message : String(error)}]`,
        );
        this.reject(socket, 500, 'Internal Server Error');
      });
    });
  }

  async onModuleDestroy(): Promise<void> {
    for (const connection of this.connections.values()) {
      this.closeConnection(connection, 1001, '服务端关闭');
    }
    this.connections.clear();
  }

  private async handleUpgrade(request: IncomingMessage, socket: Duplex): Promise<void> {
    // 升级阶段的连接也需要兜底 error 监听，避免客户端中断触发未处理的 ECONNRESET
    socket.on('error', () => undefined);
    const url = new URL(request.url ?? '', 'http://localhost');
    if (url.pathname !== '/infra/ws' && url.pathname !== '/admin-api/infra/ws') {
      this.reject(socket, 404, 'Not Found');
      return;
    }
    const key = request.headers['sec-websocket-key'];
    if (typeof key !== 'string' || key.trim() === '') {
      this.reject(socket, 400, 'Bad Request');
      return;
    }
    const token = url.searchParams.get('token');
    if (!token) {
      this.reject(socket, 401, 'Unauthorized');
      return;
    }
    let payload;
    try {
      payload = await this.tokenService.checkAccessToken(token);
    } catch {
      this.reject(socket, 401, 'Unauthorized');
      return;
    }
    const accept = createHash('sha1')
      .update(`${key.trim()}${WS_GUID}`)
      .digest('base64');
    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '',
        '',
      ].join('\r\n'),
    );

    this.connectionSeq += 1;
    const connection: WsConnection = {
      id: `ws-${this.connectionSeq}`,
      socket,
      buffer: Buffer.alloc(0),
      userId: BigInt(payload.userId),
      userType: payload.userType,
      tenantId: payload.tenantId !== undefined ? BigInt(payload.tenantId) : undefined,
      clientId: url.searchParams.get('clientId'),
      open: true,
    };
    // 同一客户端重连时替换旧连接
    if (connection.clientId) {
      this.realtime.closeByClientId(connection.userId, connection.userType, connection.clientId);
    }
    this.connections.set(connection.id, connection);
    this.realtime.register({
      id: connection.id,
      transport: 'WEBSOCKET',
      userId: connection.userId,
      userType: connection.userType,
      tenantId: connection.tenantId,
      clientId: connection.clientId,
      send: (type, content) => this.sendText(connection, JSON.stringify({ type, content })),
      close: (reason) => this.closeConnection(connection, 1000, reason),
    });

    socket.on('data', (chunk: Buffer) => this.onData(connection, chunk));
    socket.on('error', () => this.cleanup(connection));
    socket.on('close', () => this.cleanup(connection));
    // 已连接后也确保 error 事件不会冒泡导致进程退出
    if (socket.destroyed) {
      this.cleanup(connection);
    }
  }

  private reject(socket: Duplex, status: number, text: string): void {
    if (socket.destroyed) {
      return;
    }
    const body = Buffer.from(text, 'utf8');
    socket.write(
      `HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${body.length}\r\n\r\n`,
    );
    socket.end(body);
  }

  private onData(connection: WsConnection, chunk: Buffer): void {
    if (!connection.open) {
      return;
    }
    connection.buffer = Buffer.concat([connection.buffer, chunk]);
    while (connection.buffer.length >= 2) {
      const firstByte = connection.buffer[0];
      const secondByte = connection.buffer[1];
      const fin = (firstByte & 0x80) !== 0;
      const opcode = firstByte & 0x0f;
      const masked = (secondByte & 0x80) !== 0;
      let payloadLength = secondByte & 0x7f;
      let offset = 2;
      if (payloadLength === 126) {
        if (connection.buffer.length < offset + 2) {
          return;
        }
        payloadLength = connection.buffer.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLength === 127) {
        if (connection.buffer.length < offset + 8) {
          return;
        }
        const bigLength = connection.buffer.readBigUInt64BE(offset);
        payloadLength = Number(bigLength);
        offset += 8;
      }
      let maskKey: Buffer | null = null;
      if (masked) {
        if (connection.buffer.length < offset + 4) {
          return;
        }
        maskKey = connection.buffer.subarray(offset, offset + 4);
        offset += 4;
      }
      if (connection.buffer.length < offset + payloadLength) {
        return;
      }
      const payload = Buffer.from(
        connection.buffer.subarray(offset, offset + payloadLength),
      );
      connection.buffer = connection.buffer.subarray(offset + payloadLength);
      if (maskKey) {
        for (let index = 0; index < payload.length; index += 1) {
          payload[index] ^= maskKey[index % 4];
        }
      }
      if (!fin) {
        // 本实现仅处理单帧消息，忽略分片
        continue;
      }
      switch (opcode) {
        case 0x1:
          this.handleTextMessage(connection, payload.toString('utf8'));
          break;
        case 0x8:
          this.closeConnection(connection, 1000, '');
          break;
        case 0x9:
          this.sendFrame(connection.socket, 0xa, payload);
          break;
        default:
          break;
      }
    }
  }

  private handleTextMessage(connection: WsConnection, message: string): void {
    if (message.length === 0) {
      return;
    }
    if (message === 'ping') {
      this.sendText(connection, 'pong');
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(message);
    } catch {
      // 非 JSON 文本：回显给发送方，便于前端页面做连通性验证
      this.sendText(connection, message);
      return;
    }
    if (!parsed || typeof parsed !== 'object') {
      this.sendText(connection, message);
      return;
    }
    const jsonMessage = parsed as { type?: unknown; content?: unknown };
    if (typeof jsonMessage.type !== 'string' || jsonMessage.type === '') {
      this.sendText(connection, message);
      return;
    }
    if (jsonMessage.type === 'demo-message-send') {
      this.handleDemoMessageSend(connection, jsonMessage.content);
    }
  }

  private handleDemoMessageSend(connection: WsConnection, rawContent: unknown): void {
    let content: Record<string, unknown> = {};
    if (typeof rawContent === 'string') {
      try {
        const parsed = JSON.parse(rawContent) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          content = parsed as Record<string, unknown>;
        }
      } catch {
        content = {};
      }
    } else if (rawContent && typeof rawContent === 'object' && !Array.isArray(rawContent)) {
      content = rawContent as Record<string, unknown>;
    }
    const toUserIdRaw = content.toUserId;
    const toUserId =
      toUserIdRaw !== undefined && toUserIdRaw !== null && `${toUserIdRaw}` !== ''
        ? BigInt(String(toUserIdRaw))
        : null;
    const text = content.text !== undefined && content.text !== null ? String(content.text) : '';
    const single = toUserId !== null;
    const receive = {
      fromUserId: Number(connection.userId),
      text,
      single,
    };
    this.realtime.broadcast('demo-message-receive', JSON.stringify(receive), {
      transport: 'WEBSOCKET',
      userType: UserTypeEnum.ADMIN,
      userId: single ? toUserId : undefined,
    });
  }

  private sendText(connection: WsConnection, text: string): void {
    if (!connection.open) {
      return;
    }
    this.sendFrame(connection.socket, 0x1, Buffer.from(text, 'utf8'));
  }

  private sendFrame(socket: Duplex, opcode: number, payload: Buffer): void {
    if (socket.destroyed) {
      return;
    }
    const length = payload.length;
    let header: Buffer;
    if (length < 126) {
      header = Buffer.from([0x80 | opcode, length]);
    } else if (length <= 0xffff) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }
    socket.write(Buffer.concat([header, payload]));
  }

  private closeConnection(connection: WsConnection, code: number, reason: string): void {
    if (!connection.open) {
      return;
    }
    connection.open = false;
    if (!connection.socket.destroyed) {
      const payload = Buffer.alloc(2 + Buffer.byteLength(reason, 'utf8'));
      payload.writeUInt16BE(code, 0);
      payload.write(reason, 2, 'utf8');
      this.sendFrame(connection.socket, 0x8, payload);
      connection.socket.end();
    }
  }

  private cleanup(connection: WsConnection): void {
    connection.open = false;
    this.connections.delete(connection.id);
    this.realtime.unregister(connection.id);
  }
}
