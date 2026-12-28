import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 操作日志分页查询，对应芋道 OperateLogPageReqVO */
export class OperateLogPageReqDto extends PageParam {
  /** 用户编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;

  /** 操作模块业务编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bizId?: number;

  /** 操作模块，模糊匹配 */
  @IsOptional()
  @IsString()
  type?: string;

  /** 操作名，模糊匹配 */
  @IsOptional()
  @IsString()
  subType?: string;

  /** 操作明细，模糊匹配 */
  @IsOptional()
  @IsString()
  action?: string;

  /** 开始时间范围 */
  @IsOptional()
  createTime?: string | string[];
}
