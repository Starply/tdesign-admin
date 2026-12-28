import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** OAuth2 客户端分页查询，对应芋道 OAuth2ClientPageReqVO */
export class OAuth2ClientPageReqDto extends PageParam {
  /** 应用名，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 状态（0开启 1禁用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** OAuth2 客户端创建/修改请求，对应芋道 OAuth2ClientSaveReqVO */
export class OAuth2ClientSaveReqDto {
  /** 编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 客户端编号 */
  @IsNotEmpty({ message: '客户端编号不能为空' })
  @IsString()
  clientId: string;

  /** 客户端密钥 */
  @IsNotEmpty({ message: '客户端密钥不能为空' })
  @IsString()
  secret: string;

  /** 应用名 */
  @IsNotEmpty({ message: '应用名不能为空' })
  @IsString()
  name: string;

  /** 应用图标 */
  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true }, { message: '应用图标的地址不正确' })
  logo?: string;

  /** 应用描述 */
  @IsOptional()
  @IsString()
  description?: string;

  /** 状态（0开启 1禁用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  /** 访问令牌的有效期（秒） */
  @Type(() => Number)
  @IsInt({ message: '访问令牌有效期不能为空' })
  accessTokenValiditySeconds: number;

  /** 刷新令牌的有效期（秒） */
  @Type(() => Number)
  @IsInt({ message: '刷新令牌有效期不能为空' })
  refreshTokenValiditySeconds: number;

  /** 回调地址列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  redirectUris?: string[];

  /** 授权类型列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  authorizedGrantTypes?: string[];

  /** 授权范围列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  scopes?: string[];

  /** 自动授权的 scope 列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  autoApproveScopes?: string[];

  /** 权限列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  authorities?: string[];

  /** 资源列表 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  resourceIds?: string[];

  /** 附加信息（JSON 字符串） */
  @IsOptional()
  @IsString()
  additionalInformation?: string;
}
