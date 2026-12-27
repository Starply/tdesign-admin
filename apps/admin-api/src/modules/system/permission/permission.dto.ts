import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional } from 'class-validator';

/** 赋予角色菜单请求，对应芋道 PermissionAssignRoleMenuReqVO */
export class PermissionAssignRoleMenuReqDto {
  @Type(() => Number)
  @IsInt({ message: '角色编号不能为空' })
  roleId: number;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  menuIds: number[] = [];
}

/** 赋予角色数据权限请求，对应芋道 PermissionAssignRoleDataScopeReqVO */
export class PermissionAssignRoleDataScopeReqDto {
  @Type(() => Number)
  @IsInt({ message: '角色编号不能为空' })
  roleId: number;

  @Type(() => Number)
  @IsInt({ message: '数据范围不能为空' })
  @IsIn([1, 2, 3, 4, 5], { message: '数据范围必须是 1,2,3,4,5' })
  dataScope: number;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  dataScopeDeptIds: number[] = [];
}

/** 赋予用户角色请求，对应芋道 PermissionAssignUserRoleReqVO */
export class PermissionAssignUserRoleReqDto {
  @Type(() => Number)
  @IsInt({ message: '用户编号不能为空' })
  userId: number;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  roleIds: number[] = [];
}
