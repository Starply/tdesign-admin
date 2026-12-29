import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 文件配置分页查询，对应芋道 FileConfigPageReqVO */
export class FileConfigPageReqDto extends PageParam {
  /** 配置名称 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 存储器类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  storage?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 文件配置保存请求，对应芋道 FileConfigSaveReqVO */
export class FileConfigSaveReqDto {
  /** 配置编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 配置名称 */
  @IsNotEmpty({ message: '配置名称不能为空' })
  @IsString()
  name: string;

  /** 存储器类型 */
  @Type(() => Number)
  @IsInt({ message: '存储器类型不能为空' })
  storage: number;

  /** 存储配置 */
  @IsObject({ message: '配置不能为空' })
  config: Record<string, unknown>;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;
}
