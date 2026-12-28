import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 短信模板分页查询，对应芋道 SmsTemplatePageReqVO */
export class SmsTemplatePageReqDto extends PageParam {
  /** 模板类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  type?: number;

  /** 状态（0开启 1禁用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 模板编码，模糊匹配 */
  @IsOptional()
  @IsString()
  code?: string;

  /** 模板内容，模糊匹配 */
  @IsOptional()
  @IsString()
  content?: string;

  /** API 模板编号，模糊匹配 */
  @IsOptional()
  @IsString()
  apiTemplateId?: string;

  /** 短信渠道编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  channelId?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 短信模板创建/修改请求，对应芋道 SmsTemplateSaveReqVO */
export class SmsTemplateSaveReqDto {
  /** 编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 模板类型 */
  @Type(() => Number)
  @IsInt({ message: '模板类型不能为空' })
  type: number;

  /** 状态（0开启 1禁用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 模板编码 */
  @IsNotEmpty({ message: '模板编码不能为空' })
  @IsString()
  code: string;

  /** 模板名称 */
  @IsNotEmpty({ message: '模板名称不能为空' })
  @IsString()
  name: string;

  /** 模板内容 */
  @IsNotEmpty({ message: '模板内容不能为空' })
  @IsString()
  content: string;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;

  /** 短信 API 的模板编号 */
  @IsOptional()
  @IsString()
  apiTemplateId?: string;

  /** 短信渠道编号 */
  @Type(() => Number)
  @IsInt({ message: '短信渠道不能为空' })
  channelId: number;
}

/** 短信发送请求，对应芋道 SmsTemplateSendReqVO */
export class SmsTemplateSendReqDto {
  /** 手机号 */
  @IsOptional()
  @IsString()
  mobile?: string;

  /** 模板编码 */
  @IsNotEmpty({ message: '模板编码不能为空' })
  @IsString()
  templateCode: string;

  /** 模板参数 */
  @IsOptional()
  @IsObject()
  templateParams?: Record<string, unknown>;
}
