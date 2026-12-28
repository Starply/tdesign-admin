import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 短信日志分页查询，对应芋道 SmsLogPageReqVO */
export class SmsLogPageReqDto extends PageParam {
  /** 短信渠道编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  channelId?: number;

  /** 短信模板编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  templateId?: number;

  /** 手机号，模糊匹配 */
  @IsOptional()
  @IsString()
  mobile?: string;

  /** 发送状态 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sendStatus?: number;

  /** 发送时间范围 */
  @IsOptional()
  sendTime?: string | string[];

  /** 接收状态 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  receiveStatus?: number;

  /** 接收时间范围 */
  @IsOptional()
  receiveTime?: string | string[];
}
