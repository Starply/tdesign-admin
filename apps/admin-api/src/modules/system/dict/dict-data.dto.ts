import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 字典数据分页查询，对应芋道 DictDataPageReqVO */
export class DictDataPageReqDto extends PageParam {
  /** 字典标签，模糊匹配 */
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: '字典标签长度不能超过100个字符' })
  label?: string;

  /** 字典类型 */
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: '字典类型类型长度不能超过100个字符' })
  dictType?: string;

  /** 展示状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 字典数据创建/修改请求，对应芋道 DictDataSaveReqVO */
export class DictDataSaveReqDto {
  /** 字典数据编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 显示顺序 */
  @Type(() => Number)
  @IsInt({ message: '显示顺序不能为空' })
  sort: number;

  /** 字典标签 */
  @IsNotEmpty({ message: '字典标签不能为空' })
  @IsString({ message: '字典标签不能为空' })
  @MaxLength(100, { message: '字典标签长度不能超过100个字符' })
  label: string;

  /** 字典键值 */
  @IsNotEmpty({ message: '字典键值不能为空' })
  @IsString({ message: '字典键值不能为空' })
  @MaxLength(100, { message: '字典键值长度不能超过100个字符' })
  value: string;

  /** 字典类型 */
  @IsNotEmpty({ message: '字典类型不能为空' })
  @IsString({ message: '字典类型不能为空' })
  @MaxLength(100, { message: '字典类型长度不能超过100个字符' })
  dictType: string;

  /** 状态（0正常 1停用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 颜色类型（default、primary、success、info、warning、danger） */
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: '颜色类型长度不能超过100个字符' })
  colorType?: string;

  /** CSS 样式 */
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'CSS 样式长度不能超过100个字符' })
  cssClass?: string;

  /** 备注 */
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: '备注长度不能超过 500 个字符' })
  remark?: string;
}
