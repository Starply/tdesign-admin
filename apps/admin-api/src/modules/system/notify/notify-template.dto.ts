import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 站内信模版分页查询，对应芋道 NotifyTemplatePageReqVO */
export class NotifyTemplatePageReqDto extends PageParam {
  /** 模版编码，模糊匹配 */
  @IsOptional()
  @IsString()
  code?: string;

  /** 模版名称，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 状态（0开启 1禁用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 站内信模版创建/修改请求，对应芋道 NotifyTemplateSaveReqVO */
export class NotifyTemplateSaveReqDto {
  /** 模版编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 模版名称 */
  @IsNotEmpty({ message: '模版名称不能为空' })
  @IsString({ message: '模版名称不能为空' })
  name: string;

  /** 模版编码 */
  @IsNotEmpty({ message: '模版编码不能为空' })
  @IsString({ message: '模版编码不能为空' })
  code: string;

  /** 模版类型，对应 system_notify_template_type 字典 */
  @Type(() => Number)
  @IsInt({ message: '模版类型不能为空' })
  type: number;

  /** 发送人名称 */
  @IsNotEmpty({ message: '发送人名称不能为空' })
  @IsString({ message: '发送人名称不能为空' })
  nickname: string;

  /** 模版内容 */
  @IsNotEmpty({ message: '模版内容不能为空' })
  @IsString({ message: '模版内容不能为空' })
  content: string;

  /** 状态（0开启 1禁用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: '备注长度不能超过 255 个字符' })
  remark?: string;
}

/** 站内信发送请求，对应芋道 NotifyTemplateSendReqVO */
export class NotifyTemplateSendReqDto {
  /** 用户编号 */
  @Type(() => Number)
  @IsInt({ message: '用户id不能为空' })
  userId: number;

  /** 用户类型（1会员 2管理员） */
  @Type(() => Number)
  @IsInt({ message: '用户类型不能为空' })
  userType: number;

  /** 模板编码 */
  @IsNotEmpty({ message: '模板编码不能为空' })
  @IsString({ message: '模板编码不能为空' })
  templateCode: string;

  /** 模板参数 */
  @IsOptional()
  @IsObject()
  templateParams?: Record<string, unknown>;
}
