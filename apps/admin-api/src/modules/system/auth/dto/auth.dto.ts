import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/** 账号密码登录请求，对应芋道 AuthLoginReqVO */
export class AuthLoginReqDto {
  @IsNotEmpty({ message: '登录账号不能为空' })
  @Length(4, 30, { message: '账号长度为 4-30 位' })
  @Matches(/^[a-zA-Z0-9]{4,30}$/, { message: '账号格式为数字以及字母' })
  username: string;

  @IsNotEmpty({ message: '密码不能为空' })
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  password: string;

  /** 图片验证码，验证码开启时必传（对应 CaptchaVerificationReqVO） */
  @IsOptional()
  @IsString()
  captchaVerification?: string;

  /** 登录并绑定社交用户时传递，对应 AuthLoginReqVO 的社交字段 */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '社交平台的类型不正确' })
  socialType?: number;

  @ValidateIf((req: AuthLoginReqDto) => req.socialType !== undefined && req.socialType !== null)
  @IsNotEmpty({ message: '授权码不能为空' })
  socialCode?: string;

  @ValidateIf((req: AuthLoginReqDto) => req.socialType !== undefined && req.socialType !== null)
  @IsNotEmpty({ message: '授权 state 不能为空' })
  socialState?: string;
}

/** 用户注册请求，对应芋道 AuthRegisterReqVO */
export class AuthRegisterReqDto {
  @IsNotEmpty({ message: '用户账号不能为空' })
  @Length(4, 30, { message: '用户账号长度为 4-30 个字符' })
  @Matches(/^[a-zA-Z0-9]{4,30}$/, { message: '用户账号由 数字、字母 组成' })
  username: string;

  @IsNotEmpty({ message: '用户昵称不能为空' })
  @IsString()
  @MaxLength(30, { message: '用户昵称长度不能超过 30 个字符' })
  nickname: string;

  @IsNotEmpty({ message: '密码不能为空' })
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  password: string;

  /** 图片验证码，验证码开启时必传 */
  @IsOptional()
  @IsString()
  captchaVerification?: string;
}

/** 发送短信验证码请求，对应芋道 AuthSmsSendReqVO */
export class AuthSmsSendReqDto {
  @IsNotEmpty({ message: '手机号不能为空' })
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  mobile: string;

  @Type(() => Number)
  @IsInt({ message: '发送场景不能为空' })
  @IsIn([1, 2, 3, 4, 5, 21, 22, 23], { message: '发送场景不正确' })
  scene: number;

  /** 图片验证码，验证码开启时必传 */
  @IsOptional()
  @IsString()
  captchaVerification?: string;
}

/** 短信验证码登录请求，对应芋道 AuthSmsLoginReqVO */
export class AuthSmsLoginReqDto {
  @IsNotEmpty({ message: '手机号不能为空' })
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  mobile: string;

  @IsNotEmpty({ message: '验证码不能为空' })
  @IsString()
  code: string;
}

/** 重置密码请求，对应芋道 AuthResetPasswordReqVO */
export class AuthResetPasswordReqDto {
  @IsNotEmpty({ message: '密码不能为空' })
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  password: string;

  @IsNotEmpty({ message: '手机号不能为空' })
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  mobile: string;

  @IsNotEmpty({ message: '手机短信验证码不能为空' })
  @IsString()
  code: string;
}

/** 社交快捷登录请求，对应芋道 AuthSocialLoginReqVO */
export class AuthSocialLoginReqDto {
  @Type(() => Number)
  @IsInt({ message: '社交平台的类型不能为空' })
  @IsIn([10, 20, 30, 31, 32, 34, 40, 50, 60], { message: '社交平台的类型不正确' })
  type: number;

  @IsNotEmpty({ message: '授权码不能为空' })
  @IsString()
  code: string;

  @IsNotEmpty({ message: 'state 不能为空' })
  @IsString()
  state: string;
}

/** 扫码登录确认请求，对应芋道 AuthQrcodeConfirmReqVO */
export class AuthQrcodeConfirmReqDto {
  @IsNotEmpty({ message: '二维码编号不能为空' })
  @Matches(/^[a-f0-9]{32}$/, { message: '二维码编号格式不正确' })
  qrcodeId: string;
}

/** 扫码登录轮询请求，对应芋道 AuthQrcodePollReqVO */
export class AuthQrcodePollReqDto extends AuthQrcodeConfirmReqDto {
  @IsNotEmpty({ message: '领取凭证不能为空' })
  @Matches(/^[a-f0-9]{32}$/, { message: '领取凭证格式不正确' })
  secret: string;
}
