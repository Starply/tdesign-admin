import { IsOptional, IsString } from 'class-validator';

/** 滑块验证码校验请求，对应芋道 CaptchaVO */
export class CaptchaCheckReqDto {
  /** 验证码类型，默认 blockPuzzle */
  @IsOptional()
  @IsString()
  captchaType?: string;

  /** 验证码编号，由 get 接口下发 */
  @IsString()
  token: string;

  /** 滑块坐标 JSON，例如 {"x":120,"y":5} */
  @IsString()
  pointJson: string;

  /** 校验密钥，由 get 接口下发 */
  @IsOptional()
  @IsString()
  secretKey?: string;
}
