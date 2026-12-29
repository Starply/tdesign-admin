import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, type infra_file_config } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { parseDateTimeRange } from '../../system/utils/system.util';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import type { FileConfigPageReqDto, FileConfigSaveReqDto } from './file-config.dto';
import { FileStorageService } from './file-storage.service';
import { validateAndNormalizeFileConfig, validateFilePath } from './file.util';

/**
 * 文件配置 Service，对应芋道 FileConfigServiceImpl。
 */
@Injectable()
export class FileConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileStorageService: FileStorageService,
  ) {}

  /** 创建文件配置 */
  async createFileConfig(reqVO: FileConfigSaveReqDto): Promise<bigint> {
    const config = validateAndNormalizeFileConfig(reqVO.storage, reqVO.config ?? {});
    const created = await this.prisma.client.infra_file_config.create({
      data: {
        name: reqVO.name,
        storage: reqVO.storage,
        config: JSON.stringify(config),
        remark: reqVO.remark ?? null,
        master: false,
      },
    });
    return created.id;
  }

  /** 更新文件配置 */
  async updateFileConfig(reqVO: FileConfigSaveReqDto): Promise<void> {
    const existing = await this.validateFileConfigExists(
      reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null,
    );
    const storage = reqVO.storage ?? existing!.storage;
    const config = validateAndNormalizeFileConfig(storage, reqVO.config ?? {});
    await this.prisma.client.infra_file_config.updateMany({
      where: { id: existing!.id },
      data: {
        name: reqVO.name,
        storage,
        config: JSON.stringify(config),
        remark: reqVO.remark ?? existing!.remark,
        update_time: new Date(),
      },
    });
  }

  /** 设置为主配置 */
  async updateFileConfigMaster(id: bigint): Promise<void> {
    await this.validateFileConfigExists(id);
    await this.prisma.client.infra_file_config.updateMany({
      where: { master: true, id: { not: id } },
      data: { master: false, update_time: new Date() },
    });
    await this.prisma.client.infra_file_config.updateMany({
      where: { id },
      data: { master: true, update_time: new Date() },
    });
  }

  /** 删除文件配置 */
  async deleteFileConfig(id: bigint): Promise<void> {
    const existing = await this.validateFileConfigExists(id);
    if (existing!.master) {
      throw exception(InfraErrorCodeConstants.FILE_CONFIG_DELETE_FAIL_MASTER);
    }
    await this.prisma.client.infra_file_config.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除文件配置 */
  async deleteFileConfigList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const configs = await this.prisma.client.infra_file_config.findMany({
      where: { id: { in: ids } },
    });
    if (configs.some((config) => config.master)) {
      throw exception(InfraErrorCodeConstants.FILE_CONFIG_DELETE_FAIL_MASTER);
    }
    await this.prisma.client.infra_file_config.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得文件配置 */
  async getFileConfig(id: bigint): Promise<infra_file_config | null> {
    return this.prisma.client.infra_file_config.findFirst({ where: { id } });
  }

  /** 获得文件配置分页 */
  async getFileConfigPage(
    reqVO: FileConfigPageReqDto,
  ): Promise<PageResult<infra_file_config>> {
    const where: Prisma.infra_file_configWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.storage !== undefined && reqVO.storage !== null) {
      where.storage = reqVO.storage;
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.infra_file_config.count({ where }),
      this.prisma.client.infra_file_config.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 测试文件配置：上传一个测试文件并返回访问 URL */
  async testFileConfig(id: bigint): Promise<string> {
    const config = await this.validateFileConfigExists(id);
    const testPath = `public/${randomUUID()}.jpg`;
    validateFilePath(testPath);
    // 最小 JPEG 文件头，用于验证存储通道连通性
    const content = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    return this.fileStorageService.upload(config!, content, testPath, 'image/jpeg');
  }

  private async validateFileConfigExists(id: bigint | null): Promise<infra_file_config> {
    if (id === null) {
      throw exception(InfraErrorCodeConstants.FILE_CONFIG_NOT_EXISTS);
    }
    const config = await this.getFileConfig(id);
    if (!config) {
      throw exception(InfraErrorCodeConstants.FILE_CONFIG_NOT_EXISTS);
    }
    return config;
  }
}
