import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 参数配置分页查询，对应芋道 ConfigPageReqVO */
export class ConfigPageReqDto extends PageParam {
  /** 参数分类 */
  @IsOptional()
  @IsString()
  category?: string;

  /** 参数名称 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 参数键名 */
  @IsOptional()
  @IsString()
  key?: string;

  /** 参数类型：1 系统内置，2 自定义 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  type?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 参数配置保存请求，对应芋道 ConfigSaveReqVO */
export class ConfigSaveReqDto {
  /** 参数配置编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 参数分类 */
  @IsOptional()
  @IsString()
  category?: string;

  /** 参数名称 */
  @IsNotEmpty({ message: '参数名称不能为空' })
  @IsString()
  name: string;

  /** 参数键名 */
  @IsNotEmpty({ message: '参数键名长度不能为空' })
  @IsString()
  key: string;

  /** 参数键值 */
  @IsNotEmpty({ message: '参数键值不能为空' })
  @IsString()
  value: string;

  /** 是否可见 */
  @IsOptional()
  @IsBoolean()
  visible?: boolean;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;
}
