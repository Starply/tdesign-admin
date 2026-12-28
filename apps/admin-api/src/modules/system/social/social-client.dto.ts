import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 社交客户端分页查询，对应芋道 SocialClientPageReqVO */
export class SocialClientPageReqDto extends PageParam {
  /** 应用名，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 社交平台类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  socialType?: number;

  /** 用户类型 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userType?: number;

  /** 客户端编号，模糊匹配 */
  @IsOptional()
  @IsString()
  clientId?: string;

  /** 状态（0开启 1禁用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 社交客户端创建/修改请求，对应芋道 SocialClientSaveReqVO */
export class SocialClientSaveReqDto {
  /** 编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 应用名 */
  @IsNotEmpty({ message: '应用名不能为空' })
  @IsString()
  name: string;

  /** 社交平台类型 */
  @Type(() => Number)
  @IsInt({ message: '社交平台不能为空' })
  socialType: number;

  /** 用户类型 */
  @Type(() => Number)
  @IsInt({ message: '用户类型不能为空' })
  userType: number;

  /** 客户端编号 */
  @IsNotEmpty({ message: '客户端编号不能为空' })
  @IsString()
  clientId: string;

  /** 客户端密钥 */
  @IsNotEmpty({ message: '客户端密钥不能为空' })
  @IsString()
  clientSecret: string;

  /** 企业微信的 AgentId */
  @IsOptional()
  @IsString()
  agentId?: string;

  /** 支付宝小程序的公钥 */
  @IsOptional()
  @IsString()
  publicKey?: string;

  /** 状态（0开启 1禁用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;
}
