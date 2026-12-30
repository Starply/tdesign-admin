import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 代码生成表定义分页查询，对应芋道 CodegenTablePageReqVO */
export class CodegenTablePageReqDto extends PageParam {
  /** 表名称 */
  @IsOptional()
  @IsString()
  tableName?: string;

  /** 表描述 */
  @IsOptional()
  @IsString()
  tableComment?: string;

  /** 实体类名 */
  @IsOptional()
  @IsString()
  className?: string;

  /** 创建时间范围 */
  @IsOptional()
  createTime?: string | string[];
}

/** 数据库表列表查询，对应芋道 CodegenController#getDatabaseTableList 参数 */
export class CodegenDbTableListReqDto {
  /** 数据源配置编号 */
  @Type(() => Number)
  @IsInt()
  dataSourceConfigId: number;

  /** 表名，模糊匹配 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 表描述，模糊匹配 */
  @IsOptional()
  @IsString()
  comment?: string;
}

/** 导入数据库表请求，对应芋道 CodegenCreateListReqVO */
export class CodegenCreateListReqDto {
  /** 数据源配置编号 */
  @Type(() => Number)
  @IsInt()
  dataSourceConfigId: number;

  /** 表名列表 */
  @IsArray()
  @ArrayNotEmpty({ message: '表名列表不能为空' })
  @IsString({ each: true })
  tableNames: string[];
}

/** 代码生成表定义保存请求，对应芋道 CodegenTableSaveReqVO */
export class CodegenTableSaveReqDto {
  /** 表定义编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 场景：1 管理后台，2 用户 APP */
  @Type(() => Number)
  @IsInt()
  scene: number;

  /** 表名称 */
  @IsNotEmpty({ message: '表名称不能为空' })
  @IsString()
  tableName: string;

  /** 表描述 */
  @IsNotEmpty({ message: '表描述不能为空' })
  @IsString()
  tableComment: string;

  /** 备注 */
  @IsOptional()
  @IsString()
  remark?: string;

  /** 模块名 */
  @IsNotEmpty({ message: '模块名不能为空' })
  @IsString()
  @Matches(/^[a-z][a-z0-9]*$/, { message: '模块名格式不正确，必须小写字母开头且只包含小写字母和数字' })
  moduleName: string;

  /** 业务名 */
  @IsNotEmpty({ message: '业务名不能为空' })
  @IsString()
  @Matches(/^[a-z][a-z0-9]*$/, { message: '业务名格式不正确，必须小写字母开头且只包含小写字母和数字' })
  businessName: string;

  /** 类名 */
  @IsNotEmpty({ message: '类名不能为空' })
  @IsString()
  @Matches(/^[A-Z][A-Za-z0-9]*$/, { message: '类名格式不正确，必须大写字母开头且只包含字母和数字' })
  className: string;

  /** 类描述 */
  @IsNotEmpty({ message: '类描述不能为空' })
  @IsString()
  classComment: string;

  /** 作者 */
  @IsNotEmpty({ message: '作者不能为空' })
  @IsString()
  author: string;

  /** 模板类型：1 单表，2 树表，15 子表等 */
  @Type(() => Number)
  @IsInt()
  templateType: number;

  /** 前端模板类型 */
  @Type(() => Number)
  @IsInt()
  frontType: number;

  /** 上级菜单编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  parentMenuId?: number;

  /** 主表编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  masterTableId?: number;

  /** 子表关联字段编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  subJoinColumnId?: number;

  /** 子表是否一对多 */
  @IsOptional()
  @IsBoolean()
  subJoinMany?: boolean;

  /** 树表父字段编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  treeParentColumnId?: number;

  /** 树表名称字段编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  treeNameColumnId?: number;

  /** 数据源配置编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  dataSourceConfigId?: number;
}

/** 代码生成字段定义保存请求，对应芋道 CodegenColumnSaveReqVO */
export class CodegenColumnSaveReqDto {
  /** 字段编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 表编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  tableId?: number;

  /** 字段名 */
  @IsOptional()
  @IsString()
  columnName?: string;

  /** 字段类型 */
  @IsOptional()
  @IsString()
  dataType?: string;

  /** 字段描述 */
  @IsNotEmpty({ message: '字段描述不能为空' })
  @IsString()
  columnComment: string;

  /** 是否允许为空 */
  @IsOptional()
  @IsBoolean()
  nullable?: boolean;

  /** 是否主键 */
  @IsOptional()
  @IsBoolean()
  primaryKey?: boolean;

  /** 字段排序 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ordinalPosition?: number;

  /** Java 属性类型 */
  @IsOptional()
  @IsString()
  javaType?: string;

  /** Java 属性名 */
  @IsNotEmpty({ message: 'Java 属性名不能为空' })
  @IsString()
  javaField: string;

  /** 字典类型 */
  @IsOptional()
  @IsString()
  dictType?: string;

  /** 示例 */
  @IsOptional()
  @IsString()
  example?: string;

  /** 新增操作 */
  @IsOptional()
  @IsBoolean()
  createOperation?: boolean;

  /** 修改操作 */
  @IsOptional()
  @IsBoolean()
  updateOperation?: boolean;

  /** 列表操作 */
  @IsOptional()
  @IsBoolean()
  listOperation?: boolean;

  /** 列表查询条件 */
  @IsOptional()
  @IsString()
  listOperationCondition?: string;

  /** 列表结果 */
  @IsOptional()
  @IsBoolean()
  listOperationResult?: boolean;

  /** HTML 类型 */
  @IsNotEmpty({ message: 'HTML 类型不能为空' })
  @IsString()
  htmlType: string;
}

/** 更新代码生成配置请求，对应芋道 CodegenUpdateReqVO */
export class CodegenUpdateReqDto {
  /** 表定义 */
  @IsNotEmpty({ message: '表定义不能为空' })
  @ValidateNested()
  @Type(() => CodegenTableSaveReqDto)
  table: CodegenTableSaveReqDto;

  /** 字段定义列表 */
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodegenColumnSaveReqDto)
  columns: CodegenColumnSaveReqDto[];
}
