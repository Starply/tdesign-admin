import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 短信渠道分页查询，对应芋道 SmsChannelPageReqVO */
export class SmsChannelPageReqDto extends PageParam {
  /** 状态（0开启 1禁用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 短信签名，模糊匹配 */
  @IsOptional()
  @IsString()
  signature?: string;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 短信渠道创建/修改请求，对应芋道 SmsChannelSaveReqVO */
export class SmsChannelSaveReqDto {
  /** 编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 短信签名 */
  @IsNotEmpty({ message: '短信签名不能为空' })
  @IsString()
  signature: string;

  /** 渠道编码 */
  @IsNotEmpty({ message: '渠道编码不能为空' })
  @IsString()
  code: string;

  /** 状态（0开启 1禁用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;

  /** API 账号 */
  @IsNotEmpty({ message: 'API Key 不能为空' })
  @IsString()
  apiKey: string;

  /** API 密钥 */
  @IsOptional()
  @IsString()
  apiSecret?: string;

  /** 接收状态回调地址 */
  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true }, { message: '回调 URL 格式不正确' })
  callbackUrl?: string;
}
