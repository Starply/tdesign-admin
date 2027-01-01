import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { RequestContext } from '../../../common/context/request-context';
import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  requireIdListParam,
  requireIdParam,
} from '../../system/utils/system.util';
import {
  toCodegenColumnRespVo,
  toCodegenTableRespVo,
} from '../mappers/infra.mappers';
import {
  CodegenCreateListReqDto,
  CodegenDbTableListReqDto,
  CodegenTablePageReqDto,
  CodegenUpdateReqDto,
} from './codegen.dto';
import { CodegenService } from './codegen.service';

@ApiTags('管理后台 - 代码生成器')
@Controller('infra/codegen')
export class CodegenController {
  constructor(private readonly codegenService: CodegenService) {}

  @Get('db/table/list')
  @PreAuthorize('infra:codegen:query')
  @ApiOperation({
    summary: '获得数据库自带的表定义列表',
    description: '会过滤掉已经导入 Codegen 的表',
  })
  async getDatabaseTableList(@Query() reqVO: CodegenDbTableListReqDto) {
    return this.codegenService.getDatabaseTableList(
      BigInt(reqVO.dataSourceConfigId),
      reqVO.name,
      reqVO.comment,
    );
  }

  @Get('table/list')
  @PreAuthorize('infra:codegen:query')
  @ApiOperation({ summary: '获得表定义列表' })
  @ApiQuery({ name: 'dataSourceConfigId', required: true, description: '数据源配置编号' })
  async getCodegenTableList(
    @Query('dataSourceConfigId') dataSourceConfigId?: string,
  ) {
    const list = await this.codegenService.getCodegenTableList(
      requireIdParam(dataSourceConfigId, 'dataSourceConfigId'),
    );
    return list.map((table) => toCodegenTableRespVo(table));
  }

  @Get('table/page')
  @PreAuthorize('infra:codegen:query')
  @ApiOperation({ summary: '获得表定义分页' })
  async getCodegenTablePage(@Query() reqVO: CodegenTablePageReqDto) {
    const page = await this.codegenService.getCodegenTablePage(reqVO);
    return new PageResult(
      page.list.map((table) => toCodegenTableRespVo(table)),
      page.total,
    );
  }

  @Get('detail')
  @PreAuthorize('infra:codegen:query')
  @ApiOperation({ summary: '获得表和字段的明细' })
  @ApiQuery({ name: 'tableId', required: true, description: '表编号' })
  async getCodegenDetail(@Query('tableId') tableId?: string) {
    const detail = await this.codegenService.getCodegenDetail(
      requireIdParam(tableId, 'tableId'),
    );
    return {
      table: toCodegenTableRespVo(detail.table),
      columns: detail.columns.map((column) => toCodegenColumnRespVo(column)),
    };
  }

  @Post('create-list')
  @HttpCode(200)
  @PreAuthorize('infra:codegen:create')
  @OperateLog('代码生成', '创建表定义')
  @ApiOperation({ summary: '基于数据库的表结构，创建代码生成器的表和字段定义' })
  async createCodegenList(@Body() reqVO: CodegenCreateListReqDto) {
    const nickname = RequestContext.getLoginUser()?.info?.nickname || 'admin';
    return this.codegenService.createCodegenList(nickname, reqVO);
  }

  @Put('update')
  @PreAuthorize('infra:codegen:update')
  @OperateLog('代码生成', '更新表定义')
  @ApiOperation({ summary: '更新数据库的表和字段定义' })
  async updateCodegen(@Body() reqVO: CodegenUpdateReqDto) {
    await this.codegenService.updateCodegen(reqVO);
    return true;
  }

  @Put('sync-from-db')
  @PreAuthorize('infra:codegen:update')
  @OperateLog('代码生成', '同步表定义')
  @ApiOperation({ summary: '基于数据库的表结构，同步数据库的表和字段定义' })
  @ApiQuery({ name: 'tableId', required: true, description: '表编号' })
  async syncCodegenFromDB(@Query('tableId') tableId?: string) {
    await this.codegenService.syncCodegenFromDB(
      requireIdParam(tableId, 'tableId'),
    );
    return true;
  }

  @Delete('delete')
  @PreAuthorize('infra:codegen:delete')
  @OperateLog('代码生成', '删除表定义')
  @ApiOperation({ summary: '删除数据库的表和字段定义' })
  @ApiQuery({ name: 'tableId', required: true, description: '表编号' })
  async deleteCodegen(@Query('tableId') tableId?: string) {
    await this.codegenService.deleteCodegen(requireIdParam(tableId, 'tableId'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('infra:codegen:delete')
  @OperateLog('代码生成', '批量删除表定义')
  @ApiOperation({ summary: '批量删除数据库的表和字段定义' })
  @ApiQuery({ name: 'tableIds', required: true, description: '表编号列表' })
  async deleteCodegenList(@Query('tableIds') tableIds?: string | string[]) {
    await this.codegenService.deleteCodegenList(
      requireIdListParam(tableIds, 'tableIds'),
    );
    return true;
  }

  @Get('preview')
  @PreAuthorize('infra:codegen:preview')
  @ApiOperation({ summary: '预览生成代码' })
  @ApiQuery({ name: 'tableId', required: true, description: '表编号' })
  async previewCodegen(@Query('tableId') tableId?: string) {
    return this.codegenService.previewCodegen(
      requireIdParam(tableId, 'tableId'),
    );
  }

  @Get('download')
  @PreAuthorize('infra:codegen:download')
  @ApiOperation({ summary: '下载生成代码' })
  @ApiQuery({ name: 'tableId', required: true, description: '表编号' })
  async downloadCodegen(
    @Query('tableId') tableId: string | undefined,
    @Res() response: Response,
  ) {
    const buffer = await this.codegenService.downloadCodegen(
      requireIdParam(tableId, 'tableId'),
    );
    response.setHeader('Content-Disposition', 'attachment;filename=codegen.zip');
    response.setHeader('Content-Type', 'application/zip');
    response.setHeader('Content-Length', String(buffer.length));
    response.end(buffer);
  }
}
