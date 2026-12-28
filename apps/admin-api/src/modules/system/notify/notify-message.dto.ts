import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 查询参数中的布尔值解析，兼容 true / false 字符串与数字 */
function parseQueryBoolean({ value }: { value: unknown }): boolean | undefined {
  if (value === true || value === 'true' || value === 1 || value === '1') {
    return true;
  }
  if (value === false || value === 'false' || value === 0 || value === '0') {
    return false;
  }
  return undefined;
}

/** 站内信分页查询（管理端），对应芋道 NotifyMessagePageReqVO */
export class NotifyMessagePageReqDto extends PageParam {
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

  /** 模板编码，模糊匹配 */
  @IsOptional()
  @IsString()
  templateCode?: string;

  /** 模版类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  templateType?: number;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 我的站内信分页查询，对应芋道 NotifyMessageMyPageReqVO */
export class NotifyMessageMyPageReqDto extends PageParam {
  /** 是否已读 */
  @IsOptional()
  @Transform(parseQueryBoolean)
  @IsBoolean()
  readStatus?: boolean | string;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}
