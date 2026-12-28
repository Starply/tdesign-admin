import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 租户套餐分页查询，对应芋道 TenantPackagePageReqVO */
export class TenantPackagePageReqDto extends PageParam {
  /** 套餐名 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 租户套餐创建/修改请求，对应芋道 TenantPackageSaveReqVO */
export class TenantPackageSaveReqDto {
  /** 套餐编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 套餐名 */
  @IsNotEmpty({ message: '套餐名不能为空' })
  @IsString({ message: '套餐名不能为空' })
  name: string;

  /** 状态（0正常 1停用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  @IsIn([0, 1], { message: '状态必须是 0,1' })
  status: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;

  /** 关联的菜单编号 */
  @Type(() => Number)
  @IsArray({ message: '关联的菜单编号不能为空' })
  @IsInt({ each: true, message: '关联的菜单编号不能为空' })
  menuIds: number[];
}
