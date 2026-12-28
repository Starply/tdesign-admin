import { createHash, randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { RequestContext } from '../../../common/context/request-context';
import { exception } from '../../../common/exception/service-exception.util';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';

const EXPIRE_SECONDS = 180;
const STATUS_WAITING = '0';
const STATUS_CONFIRMED = '1';

const CREATE_SCRIPT = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('HSET', KEYS[1], 'status', ARGV[1], 'secretHash', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1
`;
const CONFIRM_SCRIPT = `
local status = redis.call('HGET', KEYS[1], 'status')
if not status then return nil end
if status == ARGV[3] then return redis.call('HGET', KEYS[1], 'userId') end
if status ~= ARGV[2] then return nil end
redis.call('HSET', KEYS[1], 'userId', ARGV[1], 'status', ARGV[3])
return ARGV[1]
`;
const POLL_SCRIPT = `
if redis.call('HGET', KEYS[1], 'secretHash') ~= ARGV[1] then return {} end
local status = redis.call('HGET', KEYS[1], 'status')
if status == ARGV[2] then return {status} end
if status ~= ARGV[3] then return {} end
local userId = redis.call('HGET', KEYS[1], 'userId')
if not userId then return {} end
redis.call('DEL', KEYS[1])
return {status, userId}
`;

/** 扫码登录二维码响应，对应 AuthQrcodeCreateRespVO */
export interface AuthQrcodeCreateRespVo {
  qrcodeId: string;
  secret: string;
  qrContent: string;
  expiresIn: number;
}

/**
 * 扫码登录二维码 Service，对应芋道 AdminAuthQrcodeServiceImpl / AdminAuthQrcodeRedisDAO。
 */
@Injectable()
export class AuthQrcodeService {
  constructor(private readonly redis: RedisService) {}

  /** 创建扫码登录二维码 */
  async createAuthQrcode(): Promise<AuthQrcodeCreateRespVo> {
    const qrcodeId = randomUUID().replaceAll('-', '');
    const secret = randomUUID().replaceAll('-', '');
    const created = await this.redis.client.eval(
      CREATE_SCRIPT,
      1,
      this.formatKey(qrcodeId),
      STATUS_WAITING,
      this.sha256Hex(secret),
      String(EXPIRE_SECONDS),
    );
    if (Number(created) !== 1) {
      throw exception(SystemErrorCodeConstants.AUTH_QRCODE_INVALID);
    }
    return {
      qrcodeId,
      secret,
      qrContent: `YuDaoLogin:${qrcodeId}`,
      expiresIn: EXPIRE_SECONDS,
    };
  }

  /** 手机端确认扫码登录 */
  async confirmAuthQrcode(qrcodeId: string, userId: bigint): Promise<void> {
    const confirmedUserId = await this.redis.client.eval(
      CONFIRM_SCRIPT,
      1,
      this.formatKey(qrcodeId),
      userId.toString(),
      STATUS_WAITING,
      STATUS_CONFIRMED,
    );
    if (confirmedUserId === null || confirmedUserId === undefined) {
      throw exception(SystemErrorCodeConstants.AUTH_QRCODE_INVALID);
    }
    if (String(confirmedUserId) !== userId.toString()) {
      throw exception(SystemErrorCodeConstants.AUTH_QRCODE_ALREADY_CONFIRMED);
    }
  }

  /** 轮询扫码登录状态 */
  async pollAuthQrcode(
    qrcodeId: string,
    secret: string,
  ): Promise<{ status: number; userId: bigint | null }> {
    const result = (await this.redis.client.eval(
      POLL_SCRIPT,
      1,
      this.formatKey(qrcodeId),
      this.sha256Hex(secret),
      STATUS_WAITING,
      STATUS_CONFIRMED,
    )) as string[] | null;
    if (!result || result.length === 0) {
      throw exception(SystemErrorCodeConstants.AUTH_QRCODE_INVALID);
    }
    if (String(result[0]) === STATUS_WAITING) {
      return { status: 0, userId: null };
    }
    return { status: 1, userId: BigInt(String(result[1])) };
  }

  private formatKey(qrcodeId: string): string {
    const key = `auth_qrcode:${qrcodeId}`;
    const tenantId = RequestContext.getTenantId();
    return tenantId !== undefined ? `${key}:${tenantId.toString()}` : key;
  }

  private sha256Hex(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
