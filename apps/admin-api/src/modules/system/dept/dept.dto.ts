import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString } from 'class-validator';

/** 部门列表查询，对应芋道 DeptListReqVO */
export class DeptListReqDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}
