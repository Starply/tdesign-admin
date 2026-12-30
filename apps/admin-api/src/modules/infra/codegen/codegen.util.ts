/** 代码生成字段元数据（从数据库 information_schema 读取） */
export interface CodegenDbColumnMeta {
  name: string;
  dataType: string;
  comment: string;
  nullable: boolean;
  primaryKey: boolean;
  ordinalPosition: number;
}

/** 代码生成表元数据（从数据库 information_schema 读取） */
export interface CodegenDbTableMeta {
  name: string;
  comment: string;
  columns: CodegenDbColumnMeta[];
}

/** 预览生成的文件 */
export interface CodegenFile {
  filePath: string;
  code: string;
}

/** 清理注释中的英文引号，避免破坏生成代码中的字符串字面量 */
export function sanitizeComment(comment: string | null | undefined): string {
  if (!comment) {
    return '';
  }
  return comment.replace(/"/g, '“').replace(/'/g, '‘');
}

/** 下划线转小驼峰 */
export function toCamelCase(value: string): string {
  const parts = value
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return '';
  }
  return (
    parts[0] +
    parts
      .slice(1)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('')
  );
}

/** 首字母大写 */
export function upperFirst(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

/** 忽略大小写移除后缀 */
export function removeSuffixIgnoreCase(value: string, suffix: string): string {
  if (value.toLowerCase().endsWith(suffix.toLowerCase())) {
    return value.slice(0, value.length - suffix.length);
  }
  return value;
}

/** 根据表名与表注释推导代码生成默认配置 */
export function buildCodegenTableDefaults(
  tableName: string,
  tableComment: string,
): {
  moduleName: string;
  businessName: string;
  className: string;
  classComment: string;
} {
  const lowerName = tableName.toLowerCase();
  const underscoreIndex = lowerName.indexOf('_');
  const modulePart = underscoreIndex >= 0 ? lowerName.slice(0, underscoreIndex) : lowerName;
  const businessPart = underscoreIndex >= 0 ? lowerName.slice(underscoreIndex + 1) : lowerName;
  const camelBusiness = toCamelCase(businessPart);
  return {
    moduleName: modulePart.replace(/[^a-z0-9]/g, '') || 'infra',
    businessName: camelBusiness.toLowerCase() || 'business',
    className: upperFirst(camelBusiness) || 'Business',
    classComment: removeSuffixIgnoreCase(sanitizeComment(tableComment), '表'),
  };
}

/** MySQL 字段类型映射为 Java 类型 */
export function mapMysqlTypeToJava(dataType: string): string {
  const type = dataType.trim().toLowerCase();
  switch (type) {
    case 'bigint':
      return 'Long';
    case 'int':
    case 'integer':
    case 'mediumint':
    case 'smallint':
    case 'tinyint':
      return 'Integer';
    case 'bit':
    case 'boolean':
    case 'bool':
      return 'Boolean';
    case 'decimal':
    case 'numeric':
      return 'BigDecimal';
    case 'float':
      return 'Float';
    case 'double':
    case 'real':
      return 'Double';
    case 'date':
      return 'LocalDate';
    case 'datetime':
    case 'timestamp':
      return 'LocalDateTime';
    case 'time':
      return 'LocalTime';
    case 'blob':
    case 'tinyblob':
    case 'mediumblob':
    case 'longblob':
    case 'binary':
    case 'varbinary':
      return 'byte[]';
    default:
      return 'String';
  }
}

const BASE_DO_FIELDS = new Set([
  'creator',
  'createTime',
  'updater',
  'updateTime',
  'deleted',
  'tenantId',
]);

const HTML_TYPE_SUFFIX_MAPPINGS: Array<[string, string]> = [
  ['status', 'radio'],
  ['sex', 'radio'],
  ['type', 'select'],
  ['image', 'imageUpload'],
  ['file', 'fileUpload'],
  ['content', 'editor'],
  ['description', 'editor'],
  ['demo', 'editor'],
  ['time', 'datetime'],
  ['date', 'datetime'],
];

/** 构建单个字段的默认配置，对齐芋道 CodegenBuilder */
export function buildCodegenColumnDefaults(params: {
  tableId: bigint;
  meta: CodegenDbColumnMeta;
  ordinalPosition: number;
  primaryKey: boolean;
}) {
  const { tableId, meta, ordinalPosition, primaryKey } = params;
  const javaType = mapMysqlTypeToJava(meta.dataType);
  const javaField = toCamelCase(meta.name);
  const createOperation =
    !BASE_DO_FIELDS.has(javaField) && javaField !== 'id' && !primaryKey;
  const updateOperation = !BASE_DO_FIELDS.has(javaField) || primaryKey;
  const listOperation =
    (!BASE_DO_FIELDS.has(javaField) || javaField === 'createTime') &&
    !primaryKey &&
    javaField !== 'id';
  let listOperationCondition = '=';
  if (javaField.toLowerCase().endsWith('name')) {
    listOperationCondition = 'LIKE';
  } else if (
    javaField.toLowerCase().endsWith('time') ||
    javaField.toLowerCase().endsWith('date')
  ) {
    listOperationCondition = 'BETWEEN';
  }
  const listOperationResult =
    !BASE_DO_FIELDS.has(javaField) || javaField === 'createTime';

  let htmlType: string | undefined;
  const lowerField = javaField.toLowerCase();
  for (const [suffix, type] of HTML_TYPE_SUFFIX_MAPPINGS) {
    if (lowerField.endsWith(suffix)) {
      htmlType = type;
      break;
    }
  }
  if (javaType === 'Boolean') {
    htmlType = 'radio';
  } else if (javaType === 'LocalDateTime' || javaType === 'LocalDate') {
    htmlType = 'datetime';
  }
  htmlType = htmlType ?? 'input';

  return {
    table_id: tableId,
    column_name: meta.name,
    data_type: meta.dataType,
    column_comment: sanitizeComment(meta.comment),
    nullable: meta.nullable,
    primary_key: primaryKey,
    ordinal_position: ordinalPosition,
    java_type: javaType,
    java_field: javaField,
    dict_type: '',
    example: buildExample(javaField, meta.name),
    create_operation: createOperation,
    update_operation: updateOperation,
    list_operation: listOperation,
    list_operation_condition: listOperationCondition,
    list_operation_result: listOperationResult,
    html_type: htmlType,
  };
}

function buildExample(javaField: string, columnName: string): string | null {
  const field = javaField.toLowerCase();
  const column = columnName.toLowerCase();
  if (field.endsWith('id') || field.endsWith('price') || field.endsWith('count')) {
    return '1';
  }
  if (field.endsWith('name')) {
    return '张三';
  }
  if (field.endsWith('status') || field.endsWith('type')) {
    return '1';
  }
  if (column.endsWith('url')) {
    return 'https://www.iocoder.cn';
  }
  if (column.endsWith('reason')) {
    return '不喜欢';
  }
  if (
    column.endsWith('description') ||
    column.endsWith('memo') ||
    column.endsWith('remark')
  ) {
    return '你猜';
  }
  return null;
}

/** 生成代码预览文件（保持与芋道生成器类似的目录结构，内容为可读的脚手架） */
export function generateCodeFiles(
  table: {
    table_name: string;
    table_comment: string;
    module_name: string;
    business_name: string;
    class_name: string;
    class_comment: string;
    author: string;
  },
  columns: Array<{
    column_name: string;
    column_comment: string;
    java_type: string;
    java_field: string;
    primary_key: boolean;
  }>,
): CodegenFile[] {
  const moduleName = table.module_name;
  const businessName = table.business_name;
  const className = table.class_name;
  const classComment = table.class_comment || table.table_comment;
  const author = table.author;
  const basePackage = `cn.iocoder.yudao.module.${moduleName}`;
  const fieldLines = columns
    .map(
      (column) =>
        `    /** ${column.column_comment || column.column_name} */\n    private ${column.java_type} ${column.java_field};`,
    )
    .join('\n\n');
  const primaryKeyColumn =
    columns.find((column) => column.primary_key) ?? columns[0];
  const primaryKeyField = primaryKeyColumn?.java_field ?? 'id';

  const files: CodegenFile[] = [];

  files.push({
    filePath: `sql/${businessName}.sql`,
    code: `-- ${classComment} 菜单 SQL（示例，可按需调整菜单编号与权限标识）
-- 表名：${table.table_name}
-- 模块：${moduleName} / 业务：${businessName}
`,
  });

  files.push({
    filePath: `main/java/cn/iocoder/yudao/module/${moduleName}/dal/dataobject/${businessName}/${className}DO.java`,
    code: `package ${basePackage}.dal.dataobject.${businessName};

import cn.iocoder.yudao.framework.mybatis.core.dataobject.BaseDO;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

/**
 * ${classComment} DO
 *
 * @author ${author}
 */
@TableName("${table.table_name}")
@Data
@EqualsAndHashCode(callSuper = true)
public class ${className}DO extends BaseDO {

${fieldLines}
}
`,
  });

  files.push({
    filePath: `main/java/cn/iocoder/yudao/module/${moduleName}/dal/mysql/${businessName}/${className}Mapper.java`,
    code: `package ${basePackage}.dal.mysql.${businessName};

import cn.iocoder.yudao.framework.mybatis.core.mapper.BaseMapperX;
import cn.iocoder.yudao.module.${moduleName}.dal.dataobject.${businessName}.${className}DO;
import org.apache.ibatis.annotations.Mapper;

/**
 * ${classComment} Mapper
 *
 * @author ${author}
 */
@Mapper
public interface ${className}Mapper extends BaseMapperX<${className}DO> {
}
`,
  });

  files.push({
    filePath: `main/java/cn/iocoder/yudao/module/${moduleName}/service/${businessName}/${className}Service.java`,
    code: `package ${basePackage}.service.${businessName};

import cn.iocoder.yudao.framework.common.pojo.PageResult;
import cn.iocoder.yudao.module.${moduleName}.dal.dataobject.${businessName}.${className}DO;

/**
 * ${classComment} Service 接口
 *
 * @author ${author}
 */
public interface ${className}Service {

    ${className}DO get${className}(${primaryKeyColumn?.java_type ?? 'Long'} id);

    PageResult<${className}DO> get${className}Page(Object pageReqVO);

}
`,
  });

  files.push({
    filePath: `main/java/cn/iocoder/yudao/module/${moduleName}/service/${businessName}/${className}ServiceImpl.java`,
    code: `package ${basePackage}.service.${businessName};

import cn.iocoder.yudao.framework.common.pojo.PageResult;
import cn.iocoder.yudao.module.${moduleName}.dal.dataobject.${businessName}.${className}DO;
import cn.iocoder.yudao.module.${moduleName}.dal.mysql.${businessName}.${className}Mapper;
import org.springframework.stereotype.Service;

/**
 * ${classComment} Service 实现类
 *
 * @author ${author}
 */
@Service
public class ${className}ServiceImpl implements ${className}Service {

    private final ${className}Mapper ${toCamelCase(className)}Mapper;

    public ${className}ServiceImpl(${className}Mapper ${toCamelCase(className)}Mapper) {
        this.${toCamelCase(className)}Mapper = ${toCamelCase(className)}Mapper;
    }

    @Override
    public ${className}DO get${className}(${primaryKeyColumn?.java_type ?? 'Long'} id) {
        return ${toCamelCase(className)}Mapper.selectById(id);
    }

    @Override
    public PageResult<${className}DO> get${className}Page(Object pageReqVO) {
        return ${toCamelCase(className)}Mapper.selectPage(pageReqVO);
    }

}
`,
  });

  files.push({
    filePath: `main/java/cn/iocoder/yudao/module/${moduleName}/controller/admin/${businessName}/${className}Controller.java`,
    code: `package ${basePackage}.controller.admin.${businessName};

import cn.iocoder.yudao.framework.common.pojo.CommonResult;
import cn.iocoder.yudao.module.${moduleName}.dal.dataobject.${businessName}.${className}DO;
import cn.iocoder.yudao.module.${moduleName}.service.${businessName}.${className}Service;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import javax.annotation.Resource;

import static cn.iocoder.yudao.framework.common.pojo.CommonResult.success;

/**
 * ${classComment} Controller
 *
 * @author ${author}
 */
@Tag(name = "管理后台 - ${classComment}")
@RestController
@RequestMapping("/${moduleName}/${businessName}")
public class ${className}Controller {

    @Resource
    private ${className}Service ${toCamelCase(className)}Service;

    @GetMapping("/get")
    @Operation(summary = "获得${classComment}")
    @PreAuthorize("@ss.hasPermission('${moduleName}:${businessName}:query')")
    public CommonResult<${className}DO> get${className}(@RequestParam("${primaryKeyField}") ${primaryKeyColumn?.java_type ?? 'Long'} ${primaryKeyField}) {
        return success(${toCamelCase(className)}Service.get${className}(${primaryKeyField}));
    }

}
`,
  });

  files.push({
    filePath: `main/web/src/views/${moduleName}/${businessName}/index.vue`,
    code: `<script setup lang="ts">
// ${classComment} 页面（由代码生成器生成）
</script>

<template>
  <div class="app-container">
    <h2>${classComment}</h2>
  </div>
</template>
`,
  });

  return files;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let value = i;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[i] = value >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** 构建不压缩的 ZIP 文件（ZIP stored），避免额外依赖 */
export function buildStoredZip(files: CodegenFile[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const name = Buffer.from(file.filePath.replace(/\\/g, '/'), 'utf8');
    const data = Buffer.from(file.code, 'utf8');
    const checksum = crc32(data);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localHeader.writeUInt16LE(0, 28);
    localParts.push(localHeader, name, data);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    centralParts.push(centralHeader, name);

    offset += localHeader.length + name.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, end]);
}
