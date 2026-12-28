import { Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

/** 部门列表查询，对应芋道 DeptListReqVO */
export class DeptListReqDto {
  /** 部门名称，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 展示状态（0正常 1停用） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 部门创建/修改请求，对应芋道 DeptSaveReqVO */
export class DeptSaveReqDto {
  /** 部门编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 部门名称 */
  @IsNotEmpty({ message: '部门名称不能为空' })
  @IsString({ message: '部门名称不能为空' })
  @Matches(/\S/, { message: '部门名称不能为空' })
  @MaxLength(30, { message: '部门名称长度不能超过 30 个字符' })
  name: string;

  /** 父部门编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  parentId?: number | null;

  /** 显示顺序 */
  @Type(() => Number)
  @IsInt({ message: '显示顺序不能为空' })
  sort: number;

  /** 负责人的用户编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  leaderUserId?: number | null;

  /** 联系电话 */
  @IsOptional()
  @IsString()
  @MaxLength(11, { message: '联系电话长度不能超过11个字符' })
  phone?: string | null;

  /** 邮箱 */
  @ValidateIf(
    (dto: DeptSaveReqDto) =>
      dto.email !== undefined && dto.email !== null && dto.email !== '',
  )
  @IsEmail({}, { message: '邮箱格式不正确' })
  @MaxLength(50, { message: '邮箱长度不能超过 50 个字符' })
  email?: string | null;

  /** 状态（0正常 1停用） */
  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  @IsIn([0, 1], { message: '修改状态必须是 0,1' })
  status: number;
}
