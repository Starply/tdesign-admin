import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 文件创建请求，对应芋道 FileCreateReqVO */
export class FileCreateReqDto {
  /** 配置编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  configId?: number;

  /** 文件名 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 文件路径 */
  @IsOptional()
  @IsString()
  path?: string;

  /** 文件 URL */
  @IsOptional()
  @IsString()
  url?: string;

  /** 文件类型 */
  @IsOptional()
  @IsString()
  type?: string;

  /** 文件大小 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  size?: number;
}

/** 文件分页查询，对应芋道 FilePageReqVO */
export class FilePageReqDto extends PageParam {
  /** 文件路径 */
  @IsOptional()
  @IsString()
  path?: string;

  /** 文件类型 */
  @IsOptional()
  @IsString()
  type?: string;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}
