import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** 菜单列表查询，对应芋道 MenuListReqVO */
export class MenuListReqDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 菜单创建/修改请求，对应芋道 MenuSaveVO */
export class MenuSaveReqDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  @IsNotEmpty({ message: '菜单名称不能为空' })
  @MaxLength(50, { message: '菜单名称长度不能超过50个字符' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  permission?: string;

  @Type(() => Number)
  @IsInt({ message: '菜单类型不能为空' })
  type: number;

  @Type(() => Number)
  @IsInt({ message: '显示顺序不能为空' })
  sort: number;

  @Type(() => Number)
  @IsInt({ message: '父菜单 ID 不能为空' })
  parentId: number;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: '路由地址不能超过200个字符' })
  path?: string;

  @IsOptional()
  @IsString()
  icon?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: '组件路径不能超过255个字符' })
  component?: string;

  @IsOptional()
  @IsString()
  componentName?: string;

  @Type(() => Number)
  @IsInt({ message: '状态不能为空' })
  status: number;

  @IsOptional()
  @IsBoolean()
  visible?: boolean;

  @IsOptional()
  @IsBoolean()
  keepAlive?: boolean;

  @IsOptional()
  @IsBoolean()
  alwaysShow?: boolean;
}
