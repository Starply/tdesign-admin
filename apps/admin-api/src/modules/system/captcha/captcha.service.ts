import { randomInt, randomBytes, randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { exception } from '../../../common/exception/service-exception.util';
import { AppConfigService } from '../../../framework/config/app-config.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';

/** 支持的验证码类型，对应 AJ-Captcha 的 blockPuzzle */
const CAPTCHA_TYPE_BLOCK_PUZZLE = 'blockPuzzle';
/** 背景图宽度 */
export const CAPTCHA_WIDTH = 310;
/** 背景图高度 */
export const CAPTCHA_HEIGHT = 155;
/** 滑块尺寸 */
export const CAPTCHA_PIECE_SIZE = 48;
/** 允许的横向误差（像素） */
const CAPTCHA_TOLERANCE = 5;
/** Redis 挑战缓存键，与芋道 AJ-Captcha 的 token 缓存保持一致 */
const CAPTCHA_CACHE_KEY = 'captcha:block-puzzle:%s';

/** 滑块验证码挑战，保存在 Redis 中，按 token 索引 */
interface CaptchaChallenge {
  /** 缺口横坐标 */
  x: number;
  /** 缺口纵坐标 */
  y: number;
  /** 校验用密钥 */
  secretKey: string;
}

/** 验证码响应，对应芋道 CaptchaVO */
export interface CaptchaVo {
  captchaType: string;
  token: string;
  secretKey: string;
  originalImageBase64: string;
  jigsawImageBase64: string;
}

/** 背景装饰元素，两张图共用，保证滑块内容与背景一致 */
interface CaptchaScene {
  hue: number;
  circles: { cx: number; cy: number; r: number; opacity: number }[];
  bandHeight: number;
  bandOpacity: number;
}

/**
 * 滑块验证码 Service，等价实现芋道接入的 AJ-Captcha：
 * 1. `get` 生成挑战并写入 Redis（含缺口坐标），返回背景图与滑块图；
 * 2. `check` 校验滑块位置，供前端确认拖拽是否通过；
 * 3. `verification` 在登录等业务接口中一次性消费 `captchaVerification`。
 */
@Injectable()
export class CaptchaService {
  constructor(
    private readonly config: AppConfigService,
    private readonly redis: RedisService,
  ) {}

  /** 生成滑块验证码，对应 CaptchaService#get */
  async getCaptcha(type?: string): Promise<CaptchaVo> {
    const captchaType = type && type !== '' ? type : CAPTCHA_TYPE_BLOCK_PUZZLE;
    if (captchaType !== CAPTCHA_TYPE_BLOCK_PUZZLE) {
      throw exception(SystemErrorCodeConstants.CAPTCHA_TYPE_UNSUPPORTED, captchaType);
    }
    const token = randomUUID().replace(/-/g, '');
    const secretKey = randomBytes(8).toString('hex');
    const x = randomInt(20, CAPTCHA_WIDTH - CAPTCHA_PIECE_SIZE - 20);
    const y = randomInt(20, CAPTCHA_HEIGHT - CAPTCHA_PIECE_SIZE - 20);
    const challenge: CaptchaChallenge = { x, y, secretKey };
    await this.redis.set(
      this.buildCacheKey(token),
      JSON.stringify(challenge),
      this.config.captcha.expireSeconds,
    );
    const scene = this.buildScene();
    return {
      captchaType,
      token,
      secretKey,
      originalImageBase64: this.toBase64(this.renderBackground(scene, challenge)),
      jigsawImageBase64: this.toBase64(this.renderPiece(scene, challenge)),
    };
  }

  /** 校验滑块位置，对应 CaptchaService#checkCaptcha */
  async checkCaptcha(token: string, pointJson: string): Promise<boolean> {
    const challenge = await this.getChallenge(token);
    const x = this.parsePointX(pointJson);
    if (x === null || Math.abs(x - challenge.x) > CAPTCHA_TOLERANCE) {
      throw exception(SystemErrorCodeConstants.CAPTCHA_CODE_ERROR);
    }
    return true;
  }

  /**
   * 校验并消费 `captchaVerification`，对应 AJ-Captcha 的 verification。
   * 入参格式为 `base64(token---pointJson)`，校验通过后立即删除挑战，保证一次性使用。
   */
  async verification(captchaVerification: string | undefined): Promise<void> {
    if (!captchaVerification) {
      throw exception(SystemErrorCodeConstants.CAPTCHA_NOT_FOUND);
    }
    const decoded = Buffer.from(captchaVerification, 'base64').toString('utf8');
    const separator = decoded.indexOf('---');
    if (separator <= 0) {
      throw exception(SystemErrorCodeConstants.CAPTCHA_CODE_ERROR);
    }
    const token = decoded.slice(0, separator);
    const pointJson = decoded.slice(separator + 3);
    const challenge = await this.getChallenge(token);
    const x = this.parsePointX(pointJson);
    if (x === null || Math.abs(x - challenge.x) > CAPTCHA_TOLERANCE) {
      throw exception(SystemErrorCodeConstants.CAPTCHA_CODE_ERROR);
    }
    // 一次性消费，避免同一个验证码被重复使用
    await this.redis.delete(this.buildCacheKey(token));
  }

  private async getChallenge(token: string): Promise<CaptchaChallenge> {
    const raw = await this.redis.get(this.buildCacheKey(token));
    if (!raw) {
      throw exception(SystemErrorCodeConstants.CAPTCHA_NOT_FOUND);
    }
    try {
      const parsed = JSON.parse(raw) as Partial<CaptchaChallenge>;
      if (typeof parsed.x !== 'number' || typeof parsed.y !== 'number') {
        throw new Error('invalid challenge');
      }
      return {
        x: parsed.x,
        y: parsed.y,
        secretKey: typeof parsed.secretKey === 'string' ? parsed.secretKey : '',
      };
    } catch {
      throw exception(SystemErrorCodeConstants.CAPTCHA_NOT_FOUND);
    }
  }

  /** 解析 pointJson 中的横坐标，兼容 `{"x":12,"y":5}` 与纯数字两种写法 */
  private parsePointX(pointJson: string): number | null {
    if (!pointJson) {
      return null;
    }
    const text = pointJson.trim();
    if (/^-?\d+(\.\d+)?$/.test(text)) {
      return Math.round(Number(text));
    }
    try {
      const parsed = JSON.parse(text) as { x?: unknown };
      if (typeof parsed.x === 'number' && Number.isFinite(parsed.x)) {
        return Math.round(parsed.x);
      }
    } catch {
      return null;
    }
    return null;
  }

  private buildCacheKey(token: string): string {
    return CAPTCHA_CACHE_KEY.replace('%s', token);
  }

  private toBase64(svg: string): string {
    return Buffer.from(svg, 'utf8').toString('base64');
  }

  /** 生成随机装饰元素，两张图共用同一份数据以保证拼接一致 */
  private buildScene(): CaptchaScene {
    const circles: CaptchaScene['circles'] = [];
    for (let index = 0; index < 5; index += 1) {
      circles.push({
        cx: randomInt(0, CAPTCHA_WIDTH),
        cy: randomInt(0, CAPTCHA_HEIGHT),
        r: randomInt(24, 68),
        opacity: randomInt(12, 40) / 100,
      });
    }
    return {
      hue: randomInt(0, 360),
      circles,
      bandHeight: randomInt(40, 80),
      bandOpacity: randomInt(10, 28) / 100,
    };
  }

  /** 背景图：随机渐变 + 装饰图形，并在缺口位置挖出滑块形状 */
  private renderBackground(scene: CaptchaScene, challenge: CaptchaChallenge): string {
    const path = this.buildPiecePath(challenge.x, challenge.y);
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${CAPTCHA_WIDTH}" height="${CAPTCHA_HEIGHT}" viewBox="0 0 ${CAPTCHA_WIDTH} ${CAPTCHA_HEIGHT}">`,
      this.renderDefs(scene),
      `<rect width="${CAPTCHA_WIDTH}" height="${CAPTCHA_HEIGHT}" fill="url(#captcha-bg)"/>`,
      this.renderShapes(scene),
      `<path d="${path}" fill="#000" fill-opacity="0.42" stroke="#fff" stroke-opacity="0.85" stroke-width="1.5"/>`,
      '</svg>',
    ].join('');
  }

  /**
   * 滑块图：与背景图相同的坐标系与图形，只保留滑块区域内容。
   * 输出为「滑块宽度 × 背景高度」的竖条，滑块在图中保持缺口处的纵坐标，
   * 前端只需控制横向位移即可对齐（与 AJ-Captcha 的 jigsawImageBase64 一致）。
   */
  private renderPiece(scene: CaptchaScene, challenge: CaptchaChallenge): string {
    const path = this.buildPiecePath(challenge.x, challenge.y);
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${CAPTCHA_PIECE_SIZE}" height="${CAPTCHA_HEIGHT}" viewBox="${challenge.x} 0 ${CAPTCHA_PIECE_SIZE} ${CAPTCHA_HEIGHT}">`,
      this.renderDefs(scene),
      `<defs><clipPath id="captcha-piece"><path d="${path}"/></clipPath></defs>`,
      `<g clip-path="url(#captcha-piece)">`,
      `<rect width="${CAPTCHA_WIDTH}" height="${CAPTCHA_HEIGHT}" fill="url(#captcha-bg)"/>`,
      this.renderShapes(scene),
      '</g>',
      `<path d="${path}" fill="none" stroke="#fff" stroke-opacity="0.9" stroke-width="1.5"/>`,
      '</svg>',
    ].join('');
  }

  private renderDefs(scene: CaptchaScene): string {
    return [
      '<defs>',
      '<linearGradient id="captcha-bg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="',
      `${CAPTCHA_WIDTH}" y2="${CAPTCHA_HEIGHT}">`,
      `<stop offset="0%" stop-color="hsl(${scene.hue}, 72%, 58%)"/>`,
      `<stop offset="100%" stop-color="hsl(${(scene.hue + 48) % 360}, 64%, 34%)"/>`,
      '</linearGradient>',
      '</defs>',
    ].join('');
  }

  private renderShapes(scene: CaptchaScene): string {
    const shapes = scene.circles
      .map(
        (circle) =>
          `<circle cx="${circle.cx}" cy="${circle.cy}" r="${circle.r}" fill="#fff" fill-opacity="${circle.opacity}"/>`,
      )
      .join('');
    // 底部斜向色带，让背景更接近真实图片
    const band = `<rect x="-40" y="${CAPTCHA_HEIGHT - scene.bandHeight}" width="${CAPTCHA_WIDTH + 80}" height="${scene.bandHeight}" fill="#000" fill-opacity="${scene.bandOpacity}" transform="rotate(-8 ${CAPTCHA_WIDTH / 2} ${CAPTCHA_HEIGHT})"/>`;
    return shapes + band;
  }

  /**
   * 滑块形状：48x48 方块，四条边各挖一个半圆缺口（sweep=1 表示向内凹陷）。
   * 背景图的缺口与滑块图使用同一路径，保证拼接后形状一致。
   */
  private buildPiecePath(x: number, y: number): string {
    return [
      `M${x},${y}`,
      'h14',
      'a7,7 0 0 1 14,0',
      'h20',
      'v16',
      'a7,7 0 0 1 0,14',
      'v18',
      'h-20',
      'a7,7 0 0 1 -14,0',
      'h-14',
      'v-18',
      'a7,7 0 0 1 0,-14',
      'z',
    ].join(' ');
  }
}
