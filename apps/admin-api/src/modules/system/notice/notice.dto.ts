import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 通知公告分页查询，对应芋道 NoticePageReqVO */
export class NoticePageReqDto extends PageParam {
  /** 公告标题，模糊匹配 */
  @IsOptional()
  @IsString()
  title?: string;

  /** 展示状态（0正常 1关闭） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 通知公告创建/修改请求，对应芋道 NoticeSaveReqVO */
export class NoticeSaveReqDto {
  /** 公告编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 公告标题 */
  @IsNotEmpty({ message: '公告标题不能为空' })
  @IsString({ message: '公告标题不能为空' })
  @MaxLength(50, { message: '公告标题不能超过50个字符' })
  title: string;

  /** 公告类型（1通知 2公告） */
  @Type(() => Number)
  @IsInt({ message: '公告类型不能为空' })
  type: number;

  /** 公告内容 */
  @IsOptional()
  @IsString()
  content?: string;

  /** 状态（0正常 1关闭） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}
