import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 邮件日志分页查询，对应芋道 MailLogPageReqVO */
export class MailLogPageReqDto extends PageParam {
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

  /** 接收邮箱 */
  @IsOptional()
  @IsString()
  toMail?: string;

  /** 邮箱账号编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  accountId?: number;

  /** 模板编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  templateId?: number;

  /** 发送状态 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sendStatus?: number;

  /** 发送时间范围 */
  @IsOptional()
  sendTime?: string | string[];
}
