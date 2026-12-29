import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

/** 数据源配置保存请求，对应芋道 DataSourceConfigSaveReqVO */
export class DataSourceConfigSaveReqDto {
  /** 数据源编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 数据源名称 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 数据库 JDBC URL */
  @IsOptional()
  @IsString()
  url?: string;

  /** 数据库用户名 */
  @IsOptional()
  @IsString()
  username?: string;

  /** 数据库密码 */
  @IsOptional()
  @IsString()
  password?: string;
}
