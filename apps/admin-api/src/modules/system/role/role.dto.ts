import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 角色分页查询，对应芋道 RolePageReqVO */
export class RolePageReqDto extends PageParam {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  @IsOptional()
  createTime?: string | string[];
}

/** 角色创建/修改请求，对应芋道 RoleSaveReqVO */
export class RoleSaveReqDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  @IsNotEmpty({ message: '角色名称不能为空' })
  @MaxLength(30, { message: '角色名称长度不能超过 30 个字符' })
  name: string;

  @IsNotEmpty({ message: '角色标志不能为空' })
  @MaxLength(100, { message: '角色标志长度不能超过 100 个字符' })
  code: string;

  @Type(() => Number)
  @IsInt({ message: '显示顺序不能为空' })
  sort: number;

  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  @IsIn([0, 1], { message: '状态必须是 0,1' })
  status: number;

  @IsOptional()
  @IsString()
  @Length(0, 500, { message: '备注长度不能超过 500 个字符' })
  remark?: string;
}
