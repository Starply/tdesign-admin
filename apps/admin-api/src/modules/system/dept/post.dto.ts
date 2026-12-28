import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 岗位分页查询，对应芋道 PostPageReqVO */
export class PostPageReqDto extends PageParam {
  /** 岗位编码，模糊匹配 */
  @IsOptional()
  @IsString()
  code?: string;

  /** 岗位名称，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 展示状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 岗位创建/修改请求，对应芋道 PostSaveReqVO */
export class PostSaveReqDto {
  /** 岗位编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 岗位名称 */
  @IsNotEmpty({ message: '岗位名称不能为空' })
  @IsString({ message: '岗位名称不能为空' })
  @Matches(/\S/, { message: '岗位名称不能为空' })
  @MaxLength(50, { message: '岗位名称长度不能超过 50 个字符' })
  name: string;

  /** 岗位编码 */
  @IsNotEmpty({ message: '岗位编码不能为空' })
  @IsString({ message: '岗位编码不能为空' })
  @Matches(/\S/, { message: '岗位编码不能为空' })
  @MaxLength(64, { message: '岗位编码长度不能超过64个字符' })
  code: string;

  /** 显示顺序 */
  @Type(() => Number)
  @IsInt({ message: '显示顺序不能为空' })
  sort: number;

  /** 状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '状态必须是 0,1' })
  @IsIn([0, 1], { message: '状态必须是 0,1' })
  status?: number;

  /** 备注 */
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: '备注长度不能超过 500 个字符' })
  remark?: string;
}
