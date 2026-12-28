import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 租户分页查询，对应芋道 TenantPageReqVO */
export class TenantPageReqDto extends PageParam {
  /** 租户名 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 联系人 */
  @IsOptional()
  @IsString()
  contactName?: string;

  /** 联系手机 */
  @IsOptional()
  @IsString()
  contactMobile?: string;

  /** 租户状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 租户创建/修改请求，对应芋道 TenantSaveReqVO */
export class TenantSaveReqDto {
  /** 租户编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 租户名 */
  @IsNotEmpty({ message: '租户名不能为空' })
  @IsString({ message: '租户名不能为空' })
  @MaxLength(30, { message: '租户名长度不能超过 30 个字符' })
  name: string;

  /** 联系人 */
  @IsNotEmpty({ message: '联系人不能为空' })
  @IsString({ message: '联系人不能为空' })
  @MaxLength(30, { message: '联系人长度不能超过 30 个字符' })
  contactName: string;

  /** 联系手机 */
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: '联系手机长度不能超过 500 个字符' })
  contactMobile?: string;

  /** 租户状态（0正常 1停用） */
  @Type(() => Number)
  @IsInt({ message: '租户状态不能为空' })
  @IsIn([0, 1], { message: '租户状态必须是 0,1' })
  status: number;

  /** 绑定域名数组 */
  @IsOptional()
  @IsArray({ message: '绑定域名必须是数组' })
  @IsString({ each: true, message: '绑定域名必须是字符串数组' })
  websites?: string[];

  /** 租户套餐编号 */
  @Type(() => Number)
  @IsInt({ message: '租户套餐编号不能为空' })
  packageId: number;

  /** 过期时间，支持毫秒时间戳或日期字符串 */
  @ApiProperty({
    description: '过期时间，支持毫秒时间戳或日期字符串',
    example: 4070880000000,
    oneOf: [{ type: 'number' }, { type: 'string' }],
  })
  @IsNotEmpty({ message: '过期时间不能为空' })
  expireTime: number | string;

  /** 账号数量 */
  @Type(() => Number)
  @IsInt({ message: '账号数量不能为空' })
  accountCount: number;

  /** 用户账号（仅创建时传递） */
  @IsOptional()
  @Matches(/^[a-zA-Z0-9]{4,30}$/, { message: '用户账号由 数字、字母 组成' })
  username?: string;

  /** 密码（仅创建时传递） */
  @IsOptional()
  @Length(4, 16, { message: '密码长度为 4-16 位' })
  password?: string;
}
