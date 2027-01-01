import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  requireIdListParam,
  requireIdParam,
} from '../../system/utils/system.util';
import { toFileConfigRespVo } from '../mappers/infra.mappers';
import { FileConfigPageReqDto, FileConfigSaveReqDto } from './file-config.dto';
import { FileConfigService } from './file-config.service';

@ApiTags('管理后台 - 文件配置')
@Controller('infra/file-config')
export class FileConfigController {
  constructor(private readonly fileConfigService: FileConfigService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('infra:file-config:create')
  @OperateLog('文件配置', '创建文件配置')
  @ApiOperation({ summary: '创建文件配置' })
  createFileConfig(@Body() reqVO: FileConfigSaveReqDto) {
    return this.fileConfigService.createFileConfig(reqVO);
  }

  @Put('update')
  @PreAuthorize('infra:file-config:update')
  @OperateLog('文件配置', '更新文件配置')
  @ApiOperation({ summary: '更新文件配置' })
  async updateFileConfig(@Body() reqVO: FileConfigSaveReqDto) {
    await this.fileConfigService.updateFileConfig(reqVO);
    return true;
  }

  @Put('update-master')
  @PreAuthorize('infra:file-config:update')
  @OperateLog('文件配置', '设置为主配置')
  @ApiOperation({ summary: '设置为主配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async updateFileConfigMaster(@Query('id') id?: string) {
    await this.fileConfigService.updateFileConfigMaster(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete')
  @PreAuthorize('infra:file-config:delete')
  @OperateLog('文件配置', '删除文件配置')
  @ApiOperation({ summary: '删除文件配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteFileConfig(@Query('id') id?: string) {
    await this.fileConfigService.deleteFileConfig(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('infra:file-config:delete')
  @OperateLog('文件配置', '批量删除文件配置')
  @ApiOperation({ summary: '批量删除文件配置' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteFileConfigList(@Query('ids') ids?: string | string[]) {
    await this.fileConfigService.deleteFileConfigList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('infra:file-config:query')
  @ApiOperation({ summary: '获得文件配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getFileConfig(@Query('id') id?: string) {
    const config = await this.fileConfigService.getFileConfig(requireIdParam(id, 'id'));
    return config ? toFileConfigRespVo(config) : null;
  }

  @Get('page')
  @PreAuthorize('infra:file-config:query')
  @ApiOperation({ summary: '获得文件配置分页' })
  async getFileConfigPage(@Query() reqVO: FileConfigPageReqDto) {
    const page = await this.fileConfigService.getFileConfigPage(reqVO);
    return new PageResult(
      page.list.map((config) => toFileConfigRespVo(config)),
      page.total,
    );
  }

  @Get('test')
  @PreAuthorize('infra:file-config:query')
  @ApiOperation({ summary: '测试文件配置' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async testFileConfig(@Query('id') id?: string) {
    return this.fileConfigService.testFileConfig(requireIdParam(id, 'id'));
  }
}
