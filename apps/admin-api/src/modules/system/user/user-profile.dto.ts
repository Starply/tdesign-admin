import { Type } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
} from 'class-validator';

/** 用户个人资料更新请求，对应芋道 UserProfileUpdateReqVO */
export class UserProfileUpdateReqDto {
  /** 用户昵称 */
  @IsOptional()
  @IsString()
  @MaxLength(30, { message: '用户昵称长度不能超过 30 个字符' })
  nickname?: string;

  /** 用户邮箱 */
  @IsOptional()
  @IsEmail({}, { message: '邮箱格式不正确' })
  @MaxLength(50, { message: '邮箱长度不能超过 50 个字符' })
  email?: string;

  /** 手机号码 */
  @IsOptional()
  @Length(11, 11, { message: '手机号长度必须 11 位' })
  mobile?: string;

  /** 用户性别（0未知 1男 2女） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sex?: number;

  /** 角色头像 */
  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true }, { message: '头像地址格式不正确' })
  avatar?: string;
}

/** 用户个人密码更新请求，对应芋道 UserProfileUpdatePasswordReqVO */
export class UserProfileUpdatePasswordReqDto {
  /** 旧密码 */
  @IsNotEmpty({ message: '旧密码不能为空' })
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  oldPassword: string;

  /** 新密码 */
  @IsNotEmpty({ message: '新密码不能为空' })
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  newPassword: string;
}
