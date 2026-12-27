import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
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
