import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 社交用户分页查询，对应芋道 SocialUserPageReqVO */
export class SocialUserPageReqDto extends PageParam {
  /** 社交平台类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  type?: number;

  /** 昵称，模糊匹配 */
  @IsOptional()
  @IsString()
  nickname?: string;

  /** OpenID，模糊匹配 */
  @IsOptional()
  @IsString()
  openid?: string;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 社交绑定请求，对应芋道 SocialUserBindReqVO */
export class SocialUserBindReqDto {
  /** 社交平台类型 */
  @Type(() => Number)
  @IsInt({ message: '社交平台不能为空' })
  type: number;

  /** 授权码 */
  @IsNotEmpty({ message: '授权码不能为空' })
  @IsString()
  code: string;

  /** 授权状态 */
  @IsOptional()
  @IsString()
  state?: string;
}

/** 取消社交绑定请求，对应芋道 SocialUserUnbindReqVO */
export class SocialUserUnbindReqDto {
  /** 社交平台类型 */
  @Type(() => Number)
  @IsInt({ message: '社交平台不能为空' })
  type: number;

  /** OpenID */
  @IsNotEmpty({ message: 'OpenID 不能为空' })
  @IsString()
  openid: string;
}
