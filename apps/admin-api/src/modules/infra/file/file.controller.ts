import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PermitAll } from '../../../common/decorator/permit-all.decorator';
import { TenantIgnore } from '../../../common/decorator/tenant-ignore.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  requireIdListParam,
  requireIdParam,
} from '../../system/utils/system.util';
import { toFileRespVo } from '../mappers/infra.mappers';
import { FileCreateReqDto, FilePageReqDto } from './file.dto';
import { FileService, type UploadedFileLike } from './file.service';
import { detectContentType } from './file.util';
import path from 'node:path';

@ApiTags('管理后台 - 文件')
@Controller('infra/file')
export class FileController {
  constructor(private readonly fileService: FileService) {}

  @Post('upload')
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        directory: { type: 'string' },
      },
      required: ['file'],
    },
  })
  @OperateLog('文件管理', '上传文件')
  @ApiOperation({ summary: '上传文件' })
  @UseInterceptors(FileInterceptor('file'))
  uploadFile(
    @UploadedFile() file: UploadedFileLike | undefined,
    @Body('directory') directory?: string,
  ) {
    return this.fileService.uploadFile(file, directory);
  }

  @Get('presigned-url')
  @ApiOperation({ summary: '获取文件预签名上传地址' })
  @ApiQuery({ name: 'name', required: false, description: '文件名' })
  @ApiQuery({ name: 'directory', required: false, description: '目录' })
  presignPutUrl(
    @Query('name') name?: string,
    @Query('directory') directory?: string,
  ) {
    return this.fileService.presignPutUrl(name, directory);
  }

  @Post('create')
  @HttpCode(200)
  @OperateLog('文件管理', '创建文件记录')
  @ApiOperation({ summary: '创建文件记录' })
  createFile(@Body() reqVO: FileCreateReqDto) {
    return this.fileService.createFile(reqVO);
  }

  @Get('get')
  @PreAuthorize('infra:file:query')
  @ApiOperation({ summary: '获得文件' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getFile(@Query('id') id?: string) {
    const file = await this.fileService.getFile(requireIdParam(id, 'id'));
    return file ? toFileRespVo(file) : null;
  }

  @Get('page')
  @PreAuthorize('infra:file:query')
  @ApiOperation({ summary: '获得文件分页' })
  async getFilePage(@Query() reqVO: FilePageReqDto) {
    const page = await this.fileService.getFilePage(reqVO);
    return new PageResult(
      page.list.map((file) => toFileRespVo(file)),
      page.total,
    );
  }

  @Delete('delete')
  @PreAuthorize('infra:file:delete')
  @OperateLog('文件管理', '删除文件')
  @ApiOperation({ summary: '删除文件' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteFile(@Query('id') id?: string) {
    await this.fileService.deleteFile(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('infra:file:delete')
  @OperateLog('文件管理', '批量删除文件')
  @ApiOperation({ summary: '批量删除文件' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteFileList(@Query('ids') ids?: string | string[]) {
    await this.fileService.deleteFileList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get(':configId/get/*path')
  @PermitAll()
  @TenantIgnore()
  @ApiOperation({ summary: '文件下载（免登录）' })
  async downloadFile(
    @Param('configId') configIdParam: string,
    @Param('path') pathParam: string | string[],
    @Res() response: Response,
  ) {
    const configId = requireIdParam(configIdParam, 'configId');
    const rawPath = Array.isArray(pathParam) ? pathParam.join('/') : pathParam;
    const filePath = rawPath
      .split('/')
      .map((segment) => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      })
      .join('/');
    const content = await this.fileService.getFileContent(configId, filePath);
    if (!content) {
      response.status(404).end();
      return;
    }
    const contentType = detectContentType(path.basename(filePath), content);
    response.setHeader('Content-Type', contentType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(path.basename(filePath))}`,
    );
    response.send(content);
  }
}
