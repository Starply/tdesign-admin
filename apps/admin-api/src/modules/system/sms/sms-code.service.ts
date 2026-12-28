import { randomInt } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { SmsTemplateService } from './sms-template.service';

/** 短信验证码场景，对应芋道 SmsSceneEnum */
export const SMS_SCENES: Record<number, { templateCode: string; description: string }> = {
  1: { templateCode: 'user-sms-login', description: '会员用户 - 手机号登陆' },
  2: { templateCode: 'user-update-mobile', description: '会员用户 - 修改手机' },
  3: { templateCode: 'user-update-password', description: '会员用户 - 修改密码' },
  4: { templateCode: 'user-reset-password', description: '会员用户 - 忘记密码' },
  5: { templateCode: 'user-sms-register', description: '会员用户 - 手机号注册' },
  21: { templateCode: 'admin-sms-login', description: '后台用户 - 手机号登录' },
  22: { templateCode: 'admin-sms-register', description: '后台用户 - 手机号注册' },
  23: { templateCode: 'admin-reset-password', description: '后台用户 - 忘记密码' },
};

/** 短信验证码配置，对应 application.yaml 中 yudao.sms-code */
const EXPIRE_MS = 10 * 60 * 1000;
const SEND_FREQUENCY_MS = 60 * 1000;
const SEND_MAX_PER_DAY = 10;
const SEND_MAX_PER_IP_DAY = 20;
const SEND_MAX_PER_IP_HOUR = 10;
const VALIDATE_MAX = 5;
const BEGIN_CODE = 9999;
const END_CODE = 9999;

const RESERVE_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[2])
end
if count > tonumber(ARGV[1]) then
    redis.call('DECR', KEYS[1])
    return 0
end
return 1
`;
const RELEASE_SCRIPT = `
if tonumber(redis.call('GET', KEYS[1]) or '0') > 0 then
    return redis.call('DECR', KEYS[1])
end
return 0
`;

/**
 * 短信验证码 Service，对应芋道 SmsCodeServiceImpl / SmsCodeRedisDAO。
 * 说明：验证码真实发送复用 SmsTemplateService，仅写短信日志，不实际投递。
 */
@Injectable()
export class SmsCodeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly smsTemplateService: SmsTemplateService,
  ) {}

  /** 发送短信验证码 */
  async sendSmsCode(mobile: string, scene: number, createIp: string): Promise<void> {
    const sceneConfig = SMS_SCENES[scene];
    if (!sceneConfig) {
      throw exception0(
        GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code,
        `验证码场景(${scene}) 查找不到配置`,
      );
    }
    const code = await this.createSmsCode(mobile, scene, createIp);
    await this.smsTemplateService.sendSingleSms(
      mobile,
      null,
      null,
      sceneConfig.templateCode,
      { code },
    );
  }

  /** 校验并使用短信验证码 */
  async useSmsCode(
    mobile: string,
    code: string,
    scene: number,
    usedIp: string,
  ): Promise<void> {
    const smsCode = await this.validateSmsCode(mobile, code, scene);
    const now = new Date();
    const result = await this.prisma.client.system_sms_code.updateMany({
      where: { id: smsCode.id, used: 0 },
      data: { used: 1, used_time: now, used_ip: usedIp, update_time: now },
    });
    if (result.count === 0) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_USED);
    }
  }

  /** 校验短信验证码（不消费） */
  async validateSmsCode(mobile: string, code: string, scene: number) {
    const lastSmsCode = await this.prisma.client.system_sms_code.findFirst({
      where: { mobile, scene },
      orderBy: [{ create_time: 'desc' }, { id: 'desc' }],
    });
    if (!lastSmsCode) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_NOT_FOUND);
    }
    if (Date.now() - lastSmsCode.create_time.getTime() >= EXPIRE_MS) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_EXPIRED);
    }
    if (lastSmsCode.used === 1) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_USED);
    }
    const reserved = await this.tryReserve(
      `sms_code_validate_count:${lastSmsCode.id.toString()}`,
      VALIDATE_MAX,
      Math.floor(EXPIRE_MS / 1000),
    );
    if (!reserved) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_EXCEED_VALIDATE_MAXIMUM_QUANTITY);
    }
    if (lastSmsCode.code !== code) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_NOT_FOUND);
    }
    await this.release(`sms_code_validate_count:${lastSmsCode.id.toString()}`);
    return lastSmsCode;
  }

  private async createSmsCode(mobile: string, scene: number, ip: string): Promise<string> {
    const lastSmsCode = await this.prisma.client.system_sms_code.findFirst({
      where: { mobile },
      orderBy: [{ create_time: 'desc' }, { id: 'desc' }],
    });
    const lastSceneSmsCode =
      lastSmsCode && lastSmsCode.scene === scene
        ? lastSmsCode
        : await this.prisma.client.system_sms_code.findFirst({
            where: { mobile, scene },
            orderBy: [{ create_time: 'desc' }, { id: 'desc' }],
          });
    if (
      lastSceneSmsCode &&
      Date.now() - lastSceneSmsCode.create_time.getTime() < SEND_FREQUENCY_MS
    ) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_SEND_TOO_FAST);
    }
    const now = new Date();
    if (
      lastSmsCode &&
      this.isToday(lastSmsCode.create_time, now) &&
      lastSmsCode.today_index >= SEND_MAX_PER_DAY
    ) {
      throw exception(SystemErrorCodeConstants.SMS_CODE_EXCEED_SEND_MAXIMUM_QUANTITY_PER_DAY);
    }
    const dayKey = `sms_code_send_ip_count:${this.formatChina(now, 'day')}:${ip}`;
    if (!(await this.tryReserve(dayKey, SEND_MAX_PER_IP_DAY, 24 * 3600))) {
      throw exception(
        SystemErrorCodeConstants.SMS_CODE_EXCEED_SEND_MAXIMUM_QUANTITY_PER_IP_PER_DAY,
      );
    }
    const hourKey = `sms_code_send_ip_hour_count:${this.formatChina(now, 'hour')}:${ip}`;
    if (!(await this.tryReserve(hourKey, SEND_MAX_PER_IP_HOUR, 3600))) {
      await this.release(dayKey);
      throw exception(
        SystemErrorCodeConstants.SMS_CODE_EXCEED_SEND_MAXIMUM_QUANTITY_PER_IP_PER_HOUR,
      );
    }

    const codeLength = String(END_CODE).length;
    const code = String(randomInt(BEGIN_CODE, END_CODE + 1)).padStart(codeLength, '0');
    const todayIndex =
      lastSmsCode && this.isToday(lastSmsCode.create_time, now)
        ? lastSmsCode.today_index + 1
        : 1;
    await this.prisma.client.system_sms_code.create({
      data: {
        mobile,
        code,
        scene,
        today_index: todayIndex,
        create_ip: ip,
        used: 0,
      },
    });
    return code;
  }

  private async tryReserve(key: string, limit: number, timeoutSeconds: number): Promise<boolean> {
    const result = await this.redis.client.eval(
      RESERVE_SCRIPT,
      1,
      key,
      String(limit),
      String(timeoutSeconds),
    );
    return Number(result) === 1;
  }

  private async release(key: string): Promise<void> {
    await this.redis.client.eval(RELEASE_SCRIPT, 1, key);
  }

  private isToday(date: Date, now: Date): boolean {
    return this.formatChina(date, 'day') === this.formatChina(now, 'day');
  }

  /** 将 Date 转为 Asia/Shanghai 时区的日期/小时字符串 */
  private formatChina(date: Date, type: 'day' | 'hour'): string {
    const iso = new Date(date.getTime() + 8 * 3600 * 1000).toISOString();
    if (type === 'day') {
      return iso.slice(0, 10).replaceAll('-', '');
    }
    return iso.slice(0, 13).replaceAll('-', '').replace('T', '');
  }
}
