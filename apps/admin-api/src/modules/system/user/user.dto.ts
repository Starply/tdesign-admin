import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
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

import { PageParam } from '../../../common/pojo/page-param';

/** 用户分页查询，对应芋道 UserPageReqVO */
export class UserPageReqDto extends PageParam {
  @IsOptional()
  @IsString()
  username?: string;

  @IsOptional()
  @IsString()
  mobile?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  @IsOptional()
  createTime?: string | string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  deptId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  roleId?: number;
}

/** 用户创建/修改请求，对应芋道 UserSaveReqVO */
export class UserSaveReqDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  @IsNotEmpty({ message: '用户账号不能为空' })
  @Matches(/^[a-zA-Z0-9]{4,30}$/, { message: '用户账号由 数字、字母 组成' })
  @Length(4, 30, { message: '用户账号长度为 4-30 个字符' })
  username: string;

  @IsOptional()
  @IsString()
  @MaxLength(30, { message: '用户昵称长度不能超过30个字符' })
  nickname?: string;

  @IsOptional()
  @IsString()
  remark?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  deptId?: number;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  postIds?: number[];

  @ValidateIf((req: UserSaveReqDto) => req.email !== undefined && req.email !== null && req.email !== '')
  @IsEmail({}, { message: '邮箱格式不正确' })
  @MaxLength(50, { message: '邮箱长度不能超过 50 个字符' })
  email?: string;

  @ValidateIf((req: UserSaveReqDto) => req.mobile !== undefined && req.mobile !== null && req.mobile !== '')
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  mobile?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sex?: number;

  @IsOptional()
  @IsString()
  avatar?: string;

  @ValidateIf((req: UserSaveReqDto) => req.password !== undefined && req.password !== null && req.password !== '')
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  password?: string;
}

/** 重置用户密码请求，对应芋道 UserUpdatePasswordReqVO */
export class UserUpdatePasswordReqDto {
  @Type(() => Number)
  @IsInt({ message: '用户编号不能为空' })
  id: number;

  @IsNotEmpty({ message: '密码不能为空' })
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  password: string;
}

/** 修改用户状态请求，对应芋道 UserUpdateStatusReqVO */
export class UserUpdateStatusReqDto {
  @Type(() => Number)
  @IsInt({ message: '角色编号不能为空' })
  id: number;

  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  @IsIn([0, 1], { message: '修改状态必须是 0,1' })
  status: number;
}
