import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 邮件模版分页查询，对应芋道 MailTemplatePageReqVO */
export class MailTemplatePageReqDto extends PageParam {
  /** 状态（0开启 1禁用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 模版编码，模糊匹配 */
  @IsOptional()
  @IsString()
  code?: string;

  /** 模版名称，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 邮箱账号编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  accountId?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 邮件模版创建/修改请求，对应芋道 MailTemplateSaveReqVO */
export class MailTemplateSaveReqDto {
  /** 编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 模版名称 */
  @IsNotEmpty({ message: '模版名称不能为空' })
  @IsString()
  name: string;

  /** 模版编码 */
  @IsNotEmpty({ message: '模版编码不能为空' })
  @IsString()
  code: string;

  /** 发送的邮箱账号编号 */
  @Type(() => Number)
  @IsInt({ message: '邮箱账号不能为空' })
  accountId: number;

  /** 发送人名称 */
  @IsOptional()
  @IsString()
  nickname?: string;

  /** 模版标题 */
  @IsNotEmpty({ message: '模版标题不能为空' })
  @IsString()
  title: string;

  /** 模版内容 */
  @IsNotEmpty({ message: '模版内容不能为空' })
  @IsString()
  content: string;

  /** 状态（0开启 1禁用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;
}

/** 邮件发送请求，对应芋道 MailTemplateSendReqVO */
export class MailTemplateSendReqDto {
  /** 收件邮箱列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  toMails?: string[];

  /** 抄送邮箱列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ccMails?: string[];

  /** 密送邮箱列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  bccMails?: string[];

  /** 模版编码 */
  @IsNotEmpty({ message: '模版编码不能为空' })
  @IsString()
  templateCode: string;

  /** 模版参数 */
  @IsOptional()
  @IsObject()
  templateParams?: Record<string, unknown>;
}
