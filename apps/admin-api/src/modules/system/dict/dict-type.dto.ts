import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 字典类型分页查询，对应芋道 DictTypePageReqVO */
export class DictTypePageReqDto extends PageParam {
  /** 字典类型名称，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 字典类型，模糊匹配 */
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: '字典类型类型长度不能超过100个字符' })
  type?: string;

  /** 展示状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 字典类型创建/修改请求，对应芋道 DictTypeSaveReqVO */
export class DictTypeSaveReqDto {
  /** 字典类型编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 字典名称 */
  @IsNotEmpty({ message: '字典名称不能为空' })
  @IsString({ message: '字典名称不能为空' })
  @MaxLength(100, { message: '字典类型名称长度不能超过100个字符' })
  name: string;

  /** 字典类型 */
  @IsNotEmpty({ message: '字典类型不能为空' })
  @IsString({ message: '字典类型不能为空' })
  @MaxLength(100, { message: '字典类型类型长度不能超过 100 个字符' })
  type: string;

  /** 状态（0正常 1停用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: '备注长度不能超过 500 个字符' })
  remark?: string;
}
