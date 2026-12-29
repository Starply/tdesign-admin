import { Injectable } from '@nestjs/common';
import { Prisma, type infra_file } from '@prisma/client';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { parseDateTimeRange } from '../../system/utils/system.util';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import type { FileCreateReqDto, FilePageReqDto } from './file.dto';
import { FileStorageService } from './file-storage.service';
import {
  appendExtensionIfAbsent,
  buildFilePath,
  detectContentType,
  hashContent,
  validateFileContentType,
  validateFileExtensionMatchesType,
  validateFileName,
  validateFilePath,
} from './file.util';

/** 上传文件对象的最小结构，兼容 Multer 内存存储 */
export interface UploadedFileLike {
  originalname: string;
  buffer: Buffer;
  size: number;
  mimetype?: string;
}

/**
 * 文件 Service，对应芋道 FileServiceImpl。
 */
@Injectable()
export class FileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileStorageService: FileStorageService,
  ) {}

  /** 上传文件，返回访问 URL */
  async uploadFile(
    file: UploadedFileLike | undefined,
    directory?: string,
  ): Promise<string> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw exception(InfraErrorCodeConstants.FILE_IS_EMPTY);
    }
    const content = file.buffer;
    let fileName = (file.originalname ?? '').trim();
    validateFileName(fileName);
    const contentType = detectContentType(fileName, content, file.mimetype);
    validateFileContentType(contentType);
    validateFileExtensionMatchesType(fileName, contentType);
    if (!fileName) {
      fileName = hashContent(content);
    }
    fileName = appendExtensionIfAbsent(fileName, contentType);
    validateFileName(fileName);
    const filePath = buildFilePath(directory, fileName);
    validateFilePath(filePath);
    const masterConfig = await this.fileStorageService.getMasterConfigOrThrow();
    const url = await this.fileStorageService.upload(masterConfig, content, filePath, contentType);
    await this.prisma.client.infra_file.create({
      data: {
        config_id: masterConfig.id,
        name: fileName,
        path: filePath,
        url,
        type: contentType,
        size: content.length,
      },
    });
    return url;
  }

  /** 创建文件记录 */
  async createFile(reqVO: FileCreateReqDto): Promise<bigint> {
    const filePath = reqVO.path ?? '';
    validateFilePath(filePath);
    const name = reqVO.name ?? '';
    validateFileName(name);
    let type = reqVO.type ?? '';
    if (type) {
      validateFileContentType(type);
      validateFileExtensionMatchesType(name || filePath, type);
    } else {
      type = detectContentType(name || filePath, Buffer.alloc(0));
    }
    const url = (reqVO.url ?? '').split('?')[0];
    const created = await this.prisma.client.infra_file.create({
      data: {
        config_id: reqVO.configId !== undefined && reqVO.configId !== null ? BigInt(reqVO.configId) : 0n,
        name,
        path: filePath,
        url,
        type,
        size: reqVO.size ?? 0,
      },
    });
    return created.id;
  }

  /** 获得文件 */
  async getFile(id: bigint): Promise<infra_file | null> {
    return this.prisma.client.infra_file.findFirst({ where: { id } });
  }

  /** 获得文件分页 */
  async getFilePage(reqVO: FilePageReqDto): Promise<PageResult<infra_file>> {
    const where: Prisma.infra_fileWhereInput = {};
    if (reqVO.path) {
      where.path = { contains: reqVO.path };
    }
    if (reqVO.type) {
      where.type = { contains: reqVO.type };
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.infra_file.count({ where }),
      this.prisma.client.infra_file.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 删除文件 */
  async deleteFile(id: bigint): Promise<void> {
    const file = await this.validateFileExists(id);
    await this.deleteStorageFile(file!);
    await this.prisma.client.infra_file.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除文件 */
  async deleteFileList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const files = await this.prisma.client.infra_file.findMany({
      where: { id: { in: ids } },
    });
    for (const file of files) {
      await this.deleteStorageFile(file);
    }
    await this.prisma.client.infra_file.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得文件内容，用于文件下载接口 */
  async getFileContent(configId: bigint, filePath: string): Promise<Buffer | null> {
    validateFilePath(filePath);
    const config = await this.fileStorageService.getConfigById(configId);
    if (!config) {
      return null;
    }
    return this.fileStorageService.getContent(config, filePath);
  }

  /** 预签名上传地址；当前仅 DB/本地存储，直接返回不支持 */
  async presignPutUrl(_name?: string, _directory?: string): Promise<never> {
    throw exception0(
      GlobalErrorCodeConstants.NOT_IMPLEMENTED.code,
      '当前存储器不支持预签名上传',
    );
  }

  private async validateFileExists(id: bigint): Promise<infra_file> {
    const file = await this.getFile(id);
    if (!file) {
      throw exception(InfraErrorCodeConstants.FILE_NOT_EXISTS);
    }
    return file;
  }

  private async deleteStorageFile(file: infra_file): Promise<void> {
    validateFilePath(file.path);
    const config = file.config_id !== null
      ? await this.fileStorageService.getConfigById(file.config_id)
      : null;
    if (!config) {
      return;
    }
    await this.fileStorageService.delete(config, file.path);
  }
}
