import { Injectable } from '@nestjs/common';
import { PrismaClient, type Prisma, type infra_codegen_column, type infra_codegen_table } from '@prisma/client';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import {
  exception,
  exception0,
} from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { DataSourceConfigService } from '../db/data-source-config.service';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import { parseDateTimeRange } from '../../system/utils/system.util';
import type {
  CodegenCreateListReqDto,
  CodegenTablePageReqDto,
  CodegenUpdateReqDto,
} from './codegen.dto';
import {
  buildCodegenColumnDefaults,
  buildCodegenTableDefaults,
  buildStoredZip,
  generateCodeFiles,
  sanitizeComment,
  type CodegenDbColumnMeta,
  type CodegenDbTableMeta,
  type CodegenFile,
} from './codegen.util';

type RawClient = {
  $queryRawUnsafe: <T = unknown>(query: string, ...values: unknown[]) => Promise<T>;
};

/** 代码生成场景：管理后台 */
const CODEGEN_SCENE_ADMIN = 1;
/** 代码生成模板类型：树表 */
const CODEGEN_TEMPLATE_TREE = 2;
/** 代码生成模板类型：子表 */
const CODEGEN_TEMPLATE_SUB = 15;
/** 默认前端模板类型，与 Java application.yaml 中 front-type=20 对齐 */
const DEFAULT_FRONT_TYPE = 20;

/**
 * 代码生成 Service，对应芋道 CodegenServiceImpl。
 * 通过 information_schema 读取真实数据库表结构，完成导入、同步、预览与下载。
 */
@Injectable()
export class CodegenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataSourceConfigService: DataSourceConfigService,
  ) {}

  /** 获得数据库表列表（过滤掉已导入的表） */
  async getDatabaseTableList(
    dataSourceConfigId: bigint,
    name?: string,
    comment?: string,
  ): Promise<Array<{ name: string; comment: string }>> {
    const tables = await this.withDataSourceClient(dataSourceConfigId, async (client) => {
      const rows = await client.$queryRawUnsafe<
        Array<{ name: string; comment: string | null }>
      >(
        `SELECT TABLE_NAME AS name, TABLE_COMMENT AS comment
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
         ORDER BY TABLE_NAME`,
      );
      return rows.map((row) => ({
        name: String(row.name),
        comment: row.comment ? String(row.comment) : '',
      }));
    });
    const imported = await this.prisma.client.infra_codegen_table.findMany({
      where: { data_source_config_id: dataSourceConfigId },
      select: { table_name: true },
    });
    const importedNames = new Set(imported.map((item) => item.table_name));
    const nameKeyword = (name ?? '').trim().toLowerCase();
    const commentKeyword = (comment ?? '').trim().toLowerCase();
    return tables.filter((table) => {
      if (importedNames.has(table.name)) {
        return false;
      }
      if (nameKeyword && !table.name.toLowerCase().includes(nameKeyword)) {
        return false;
      }
      if (commentKeyword && !table.comment.toLowerCase().includes(commentKeyword)) {
        return false;
      }
      return true;
    });
  }

  /** 基于数据库表结构创建代码生成配置 */
  async createCodegenList(
    author: string,
    reqVO: CodegenCreateListReqDto,
  ): Promise<bigint[]> {
    const dataSourceConfigId = BigInt(reqVO.dataSourceConfigId);
    // 提前校验数据源存在
    const datasourceUrl =
      await this.dataSourceConfigService.getPrismaDatasourceUrl(dataSourceConfigId);
    if (!datasourceUrl) {
      throw exception(InfraErrorCodeConstants.DATA_SOURCE_CONFIG_NOT_EXISTS);
    }
    const ids: bigint[] = [];
    for (const tableName of reqVO.tableNames) {
      const meta = await this.fetchTableMeta(dataSourceConfigId, tableName);
      this.validateTableInfo(meta);
      const existing = await this.prisma.client.infra_codegen_table.findFirst({
        where: {
          table_name: tableName,
          data_source_config_id: dataSourceConfigId,
        },
      });
      if (existing) {
        throw exception(InfraErrorCodeConstants.CODEGEN_TABLE_EXISTS);
      }
      const defaults = buildCodegenTableDefaults(meta!.name, meta!.comment);
      const table = await this.prisma.client.infra_codegen_table.create({
        data: {
          data_source_config_id: dataSourceConfigId,
          scene: CODEGEN_SCENE_ADMIN,
          table_name: meta!.name,
          table_comment: meta!.comment,
          remark: null,
          module_name: defaults.moduleName,
          business_name: defaults.businessName,
          class_name: defaults.className,
          class_comment: defaults.classComment,
          author,
          template_type: 1,
          front_type: DEFAULT_FRONT_TYPE,
        },
      });
      const columns = this.buildColumnsData(table.id, meta!);
      await this.prisma.client.infra_codegen_column.createMany({
        data: columns,
      });
      ids.push(table.id);
    }
    return ids;
  }

  /** 更新代码生成配置 */
  async updateCodegen(reqVO: CodegenUpdateReqDto): Promise<void> {
    const tableReq = reqVO.table;
    const tableId =
      tableReq.id !== undefined && tableReq.id !== null ? BigInt(tableReq.id) : null;
    const table = await this.validateTableExists(tableId);

    // 对齐 CodegenTableSaveReqVO 中的 @AssertTrue 校验
    if (tableReq.scene === CODEGEN_SCENE_ADMIN && tableReq.parentMenuId === undefined) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '上级菜单不能为空，请前往 [修改生成配置 -> 生成信息] 界面，设置“上级菜单”字段',
      );
    }
    if (tableReq.scene === CODEGEN_SCENE_ADMIN && tableReq.parentMenuId === null) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '上级菜单不能为空，请前往 [修改生成配置 -> 生成信息] 界面，设置“上级菜单”字段',
      );
    }
    if (
      tableReq.templateType === CODEGEN_TEMPLATE_SUB &&
      (tableReq.masterTableId === undefined ||
        tableReq.masterTableId === null ||
        tableReq.subJoinColumnId === undefined ||
        tableReq.subJoinColumnId === null ||
        tableReq.subJoinMany === undefined ||
        tableReq.subJoinMany === null)
    ) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '关联的父表信息不全',
      );
    }
    if (
      tableReq.templateType === CODEGEN_TEMPLATE_TREE &&
      (tableReq.treeParentColumnId === undefined ||
        tableReq.treeParentColumnId === null ||
        tableReq.treeNameColumnId === undefined ||
        tableReq.treeNameColumnId === null)
    ) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '关联的树表信息不全',
      );
    }

    if (tableReq.templateType === CODEGEN_TEMPLATE_SUB) {
      const masterTable = await this.prisma.client.infra_codegen_table.findFirst({
        where: { id: BigInt(tableReq.masterTableId!) },
      });
      if (!masterTable) {
        throw exception(
          InfraErrorCodeConstants.CODEGEN_MASTER_TABLE_NOT_EXISTS,
          tableReq.masterTableId,
        );
      }
      const subJoinColumnId = BigInt(tableReq.subJoinColumnId!);
      const subColumnExists = reqVO.columns.some(
        (column) => column.id !== undefined && BigInt(column.id) === subJoinColumnId,
      );
      if (!subColumnExists) {
        throw exception(
          InfraErrorCodeConstants.CODEGEN_SUB_COLUMN_NOT_EXISTS,
          tableReq.subJoinColumnId,
        );
      }
    }

    const tableData: Prisma.infra_codegen_tableUpdateManyMutationInput = {
      scene: tableReq.scene,
      table_name: tableReq.tableName,
      table_comment: tableReq.tableComment,
      module_name: tableReq.moduleName,
      business_name: tableReq.businessName,
      class_name: tableReq.className,
      class_comment: tableReq.classComment,
      author: tableReq.author,
      template_type: tableReq.templateType,
      front_type: tableReq.frontType,
      update_time: new Date(),
    };
    if (tableReq.remark !== undefined) {
      tableData.remark = tableReq.remark;
    }
    if (tableReq.parentMenuId !== undefined) {
      tableData.parent_menu_id = BigInt(tableReq.parentMenuId);
    }
    if (tableReq.masterTableId !== undefined) {
      tableData.master_table_id = BigInt(tableReq.masterTableId);
    }
    if (tableReq.subJoinColumnId !== undefined) {
      tableData.sub_join_column_id = BigInt(tableReq.subJoinColumnId);
    }
    if (tableReq.subJoinMany !== undefined) {
      tableData.sub_join_many = tableReq.subJoinMany;
    }
    if (tableReq.treeParentColumnId !== undefined) {
      tableData.tree_parent_column_id = BigInt(tableReq.treeParentColumnId);
    }
    if (tableReq.treeNameColumnId !== undefined) {
      tableData.tree_name_column_id = BigInt(tableReq.treeNameColumnId);
    }
    await this.prisma.client.infra_codegen_table.updateMany({
      where: { id: table.id },
      data: tableData,
    });

    for (const columnReq of reqVO.columns) {
      if (columnReq.id === undefined || columnReq.id === null) {
        continue;
      }
      const columnData: Prisma.infra_codegen_columnUpdateManyMutationInput = {
        column_comment: columnReq.columnComment,
        java_field: columnReq.javaField,
        html_type: columnReq.htmlType,
        update_time: new Date(),
      };
      if (columnReq.tableId !== undefined) {
        columnData.table_id = BigInt(columnReq.tableId);
      }
      if (columnReq.columnName !== undefined) {
        columnData.column_name = columnReq.columnName;
      }
      if (columnReq.dataType !== undefined) {
        columnData.data_type = columnReq.dataType;
      }
      if (columnReq.nullable !== undefined) {
        columnData.nullable = columnReq.nullable;
      }
      if (columnReq.primaryKey !== undefined) {
        columnData.primary_key = columnReq.primaryKey;
      }
      if (columnReq.ordinalPosition !== undefined) {
        columnData.ordinal_position = columnReq.ordinalPosition;
      }
      if (columnReq.javaType !== undefined) {
        columnData.java_type = columnReq.javaType;
      }
      if (columnReq.dictType !== undefined) {
        columnData.dict_type = columnReq.dictType;
      }
      if (columnReq.example !== undefined) {
        columnData.example = columnReq.example;
      }
      if (columnReq.createOperation !== undefined) {
        columnData.create_operation = columnReq.createOperation;
      }
      if (columnReq.updateOperation !== undefined) {
        columnData.update_operation = columnReq.updateOperation;
      }
      if (columnReq.listOperation !== undefined) {
        columnData.list_operation = columnReq.listOperation;
      }
      if (columnReq.listOperationCondition !== undefined) {
        columnData.list_operation_condition = columnReq.listOperationCondition;
      }
      if (columnReq.listOperationResult !== undefined) {
        columnData.list_operation_result = columnReq.listOperationResult;
      }
      await this.prisma.client.infra_codegen_column.updateMany({
        where: { id: BigInt(columnReq.id), table_id: table.id },
        data: columnData,
      });
    }
  }

  /** 基于数据库表结构同步字段定义 */
  async syncCodegenFromDB(tableId: bigint): Promise<void> {
    const table = await this.validateTableExists(tableId);
    const meta = await this.fetchTableMeta(table.data_source_config_id, table.table_name);
    this.validateTableInfo(meta);

    const existingColumns = await this.prisma.client.infra_codegen_column.findMany({
      where: { table_id: tableId },
      orderBy: { ordinal_position: 'asc' },
    });
    const existingMap = new Map(existingColumns.map((column) => [column.column_name, column]));
    const newColumns = this.buildColumnsData(tableId, meta!);
    const newNames = new Set(newColumns.map((column) => column.column_name));
    const changedNames = new Set<string>();
    for (const column of newColumns) {
      const existing = existingMap.get(column.column_name);
      if (
        !existing ||
        existing.data_type !== column.data_type ||
        existing.nullable !== column.nullable ||
        existing.primary_key !== column.primary_key ||
        existing.column_comment !== column.column_comment ||
        existing.ordinal_position !== column.ordinal_position
      ) {
        changedNames.add(column.column_name);
      }
    }
    if (changedNames.size === 0) {
      throw exception(InfraErrorCodeConstants.CODEGEN_SYNC_NONE_CHANGE);
    }
    const deleteIds = existingColumns
      .filter(
        (column) =>
          !newNames.has(column.column_name) || changedNames.has(column.column_name),
      )
      .map((column) => column.id);
    if (deleteIds.length > 0) {
      await this.prisma.client.infra_codegen_column.updateMany({
        where: { id: { in: deleteIds } },
        data: { deleted: true, update_time: new Date() },
      });
    }
    const insertColumns = newColumns.filter((column) =>
      changedNames.has(column.column_name),
    );
    if (insertColumns.length > 0) {
      await this.prisma.client.infra_codegen_column.createMany({
        data: insertColumns,
      });
    }
  }

  /** 删除代码生成配置 */
  async deleteCodegen(tableId: bigint): Promise<void> {
    const table = await this.validateTableExists(tableId);
    await this.prisma.client.infra_codegen_table.updateMany({
      where: { id: table.id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.prisma.client.infra_codegen_column.updateMany({
      where: { table_id: table.id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除代码生成配置 */
  async deleteCodegenList(tableIds: bigint[]): Promise<void> {
    if (tableIds.length === 0) {
      return;
    }
    await this.prisma.client.infra_codegen_table.updateMany({
      where: { id: { in: tableIds } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.prisma.client.infra_codegen_column.updateMany({
      where: { table_id: { in: tableIds } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得表定义列表 */
  async getCodegenTableList(dataSourceConfigId: bigint): Promise<infra_codegen_table[]> {
    return this.prisma.client.infra_codegen_table.findMany({
      where: { data_source_config_id: dataSourceConfigId },
      orderBy: { id: 'desc' },
    });
  }

  /** 获得表定义分页 */
  async getCodegenTablePage(
    reqVO: CodegenTablePageReqDto,
  ): Promise<PageResult<infra_codegen_table>> {
    const where: Prisma.infra_codegen_tableWhereInput = {};
    if (reqVO.tableName) {
      where.table_name = { contains: reqVO.tableName };
    }
    if (reqVO.tableComment) {
      where.table_comment = { contains: reqVO.tableComment };
    }
    if (reqVO.className) {
      where.class_name = { contains: reqVO.className };
    }
    const createTimeRange = parseDateTimeRange(reqVO.createTime);
    if (createTimeRange) {
      where.create_time = { gte: createTimeRange[0], lte: createTimeRange[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.infra_codegen_table.count({ where }),
      this.prisma.client.infra_codegen_table.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得表定义 */
  async getCodegenTable(id: bigint): Promise<infra_codegen_table | null> {
    return this.prisma.client.infra_codegen_table.findFirst({ where: { id } });
  }

  /** 获得字段定义列表 */
  async getCodegenColumnListByTableId(
    tableId: bigint,
  ): Promise<infra_codegen_column[]> {
    return this.prisma.client.infra_codegen_column.findMany({
      where: { table_id: tableId },
      orderBy: [{ ordinal_position: 'asc' }, { id: 'asc' }],
    });
  }

  /** 获得代码生成详情（表 + 字段） */
  async getCodegenDetail(tableId: bigint): Promise<{
    table: infra_codegen_table;
    columns: infra_codegen_column[];
  }> {
    const table = await this.validateTableExists(tableId);
    const columns = await this.getCodegenColumnListByTableId(tableId);
    return { table, columns };
  }

  /** 预览生成代码 */
  async previewCodegen(tableId: bigint): Promise<CodegenFile[]> {
    return this.generationCodes(tableId);
  }

  /** 下载生成代码 ZIP */
  async downloadCodegen(tableId: bigint): Promise<Buffer> {
    const files = await this.generationCodes(tableId);
    return buildStoredZip(files);
  }

  private async generationCodes(tableId: bigint): Promise<CodegenFile[]> {
    const table = await this.validateTableExists(tableId);
    const columns = await this.getCodegenColumnListByTableId(tableId);
    return generateCodeFiles(table, columns);
  }

  private buildColumnsData(tableId: bigint, meta: CodegenDbTableMeta) {
    const hasPrimaryKey = meta.columns.some((column) => column.primaryKey);
    return meta.columns.map((column, index) =>
      buildCodegenColumnDefaults({
        tableId,
        meta: column,
        ordinalPosition: index + 1,
        primaryKey: column.primaryKey || (!hasPrimaryKey && index === 0),
      }),
    );
  }

  private validateTableInfo(meta: CodegenDbTableMeta | null): void {
    if (!meta) {
      throw exception(InfraErrorCodeConstants.CODEGEN_IMPORT_TABLE_NULL);
    }
    if (!meta.comment || meta.comment.trim() === '') {
      throw exception(InfraErrorCodeConstants.CODEGEN_TABLE_INFO_TABLE_COMMENT_IS_NULL);
    }
    if (meta.columns.length === 0) {
      throw exception(InfraErrorCodeConstants.CODEGEN_IMPORT_COLUMNS_NULL);
    }
    for (const column of meta.columns) {
      if (!column.comment || column.comment.trim() === '') {
        throw exception(
          InfraErrorCodeConstants.CODEGEN_TABLE_INFO_COLUMN_COMMENT_IS_NULL,
          column.name,
        );
      }
    }
  }

  private async validateTableExists(
    tableId: bigint | null,
  ): Promise<infra_codegen_table> {
    if (tableId === null) {
      throw exception(InfraErrorCodeConstants.CODEGEN_TABLE_NOT_EXISTS);
    }
    const table = await this.prisma.client.infra_codegen_table.findFirst({
      where: { id: tableId },
    });
    if (!table) {
      throw exception(InfraErrorCodeConstants.CODEGEN_TABLE_NOT_EXISTS);
    }
    return table;
  }

  private async fetchTableMeta(
    dataSourceConfigId: bigint,
    tableName: string,
  ): Promise<CodegenDbTableMeta | null> {
    return this.withDataSourceClient(dataSourceConfigId, async (client) => {
      const tables = await client.$queryRawUnsafe<
        Array<{ name: string; comment: string | null }>
      >(
        `SELECT TABLE_NAME AS name, TABLE_COMMENT AS comment
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
         LIMIT 1`,
        tableName,
      );
      if (tables.length === 0) {
        return null;
      }
      const columns = await client.$queryRawUnsafe<
        Array<{
          columnName: string;
          dataType: string;
          columnComment: string | null;
          isNullable: string;
          columnKey: string;
          ordinalPosition: number | bigint;
        }>
      >(
        `SELECT COLUMN_NAME AS columnName,
                DATA_TYPE AS dataType,
                COLUMN_COMMENT AS columnComment,
                IS_NULLABLE AS isNullable,
                COLUMN_KEY AS columnKey,
                ORDINAL_POSITION AS ordinalPosition
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
         ORDER BY ORDINAL_POSITION`,
        tableName,
      );
      return {
        name: String(tables[0].name),
        comment: tables[0].comment ? String(tables[0].comment) : '',
        columns: columns.map((column) => ({
          name: String(column.columnName),
          dataType: String(column.dataType).toUpperCase(),
          comment: column.columnComment ? String(column.columnComment) : '',
          nullable: String(column.isNullable).toUpperCase() === 'YES',
          primaryKey: String(column.columnKey).toUpperCase() === 'PRI',
          ordinalPosition: Number(column.ordinalPosition),
        })),
      };
    });
  }

  private async withDataSourceClient<T>(
    dataSourceConfigId: bigint,
    callback: (client: RawClient) => Promise<T>,
  ): Promise<T> {
    const datasourceUrl =
      await this.dataSourceConfigService.getPrismaDatasourceUrl(dataSourceConfigId);
    if (!datasourceUrl) {
      throw exception(InfraErrorCodeConstants.DATA_SOURCE_CONFIG_NOT_EXISTS);
    }
    if (dataSourceConfigId === 0n) {
      return callback(this.prisma.client as unknown as RawClient);
    }
    const client = new PrismaClient({ datasourceUrl });
    try {
      return await callback(client as unknown as RawClient);
    } finally {
      await client.$disconnect().catch(() => undefined);
    }
  }
}
