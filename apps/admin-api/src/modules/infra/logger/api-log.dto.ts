import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** API 访问日志分页查询，对应芋道 ApiAccessLogPageReqVO */
export class ApiAccessLogPageReqDto extends PageParam {
  /** 用户编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  /** 用户类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userType?: number;

  /** 应用名 */
  @IsOptional()
  @IsString()
  applicationName?: string;

  /** 请求地址 */
  @IsOptional()
  @IsString()
  requestUrl?: string;

  /** 开始时间范围 */
  @IsOptional()
  beginTime?: string | string[];

  /** 执行时长，大于等于，单位：毫秒 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  duration?: number;

  /** 结果码 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  resultCode?: number;
}

/** API 错误日志分页查询，对应芋道 ApiErrorLogPageReqVO */
export class ApiErrorLogPageReqDto extends PageParam {
  /** 用户编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  /** 用户类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userType?: number;

  /** 应用名 */
  @IsOptional()
  @IsString()
  applicationName?: string;

  /** 请求地址 */
  @IsOptional()
  @IsString()
  requestUrl?: string;

  /** 异常发生时间范围 */
  @IsOptional()
  exceptionTime?: string | string[];

  /** 处理状态：0 未处理，1 已处理，2 已忽略 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  processStatus?: number;
}
