import { Injectable } from '@nestjs/common';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { infra_file_config } from '@prisma/client';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { parseConfigJson } from '../mappers/infra.mappers';
import { FILE_STORAGE } from './file.util';

/**
 * 文件存储器客户端分发服务。
 * 当前实现 DB（1）与本地磁盘（10），其余存储器保留配置管理能力。
 */
@Injectable()
export class FileStorageService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得主文件配置 */
  async getMasterConfig(): Promise<infra_file_config | null> {
    return this.prisma.client.infra_file_config.findFirst({ where: { master: true } });
  }

  /** 获得主文件配置，不存在时抛出内部异常 */
  async getMasterConfigOrThrow(): Promise<infra_file_config> {
    const config = await this.getMasterConfig();
    if (!config) {
      throw exception0(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code, '客户端(master) 不能为空');
    }
    return config;
  }

  /** 按编号获得文件配置 */
  async getConfigById(id: bigint): Promise<infra_file_config | null> {
    return this.prisma.client.infra_file_config.findFirst({ where: { id } });
  }

  /** 上传文件，返回访问 URL */
  async upload(
    config: infra_file_config,
    content: Buffer,
    filePath: string,
    _contentType: string,
  ): Promise<string> {
    const configJson = parseConfigJson(config.config);
    if (config.storage === FILE_STORAGE.DB) {
      await this.prisma.client.infra_file_content.create({
        data: {
          config_id: config.id,
          path: filePath,
          content: content as unknown as Uint8Array<ArrayBuffer>,
        },
      });
      return this.formatUrl(config, filePath);
    }
    if (config.storage === FILE_STORAGE.LOCAL) {
      const basePath = String(configJson.basePath ?? '');
      const fullPath = this.resolveLocalPath(basePath, filePath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content);
      return this.formatUrl(config, filePath);
    }
    throw this.unsupportedStorage(config.storage);
  }

  /** 删除文件 */
  async delete(config: infra_file_config, filePath: string): Promise<void> {
    const configJson = parseConfigJson(config.config);
    if (config.storage === FILE_STORAGE.DB) {
      await this.prisma.client.infra_file_content.updateMany({
        where: { config_id: config.id, path: filePath },
        data: { deleted: true, update_time: new Date() },
      });
      return;
    }
    if (config.storage === FILE_STORAGE.LOCAL) {
      const basePath = String(configJson.basePath ?? '');
      const fullPath = this.resolveLocalPath(basePath, filePath);
      await fs.rm(fullPath, { force: true });
      return;
    }
    throw this.unsupportedStorage(config.storage);
  }

  /** 读取文件内容 */
  async getContent(config: infra_file_config, filePath: string): Promise<Buffer | null> {
    const configJson = parseConfigJson(config.config);
    if (config.storage === FILE_STORAGE.DB) {
      const row = await this.prisma.client.infra_file_content.findFirst({
        where: { config_id: config.id, path: filePath },
        orderBy: { id: 'desc' },
      });
      return row ? Buffer.from(row.content) : null;
    }
    if (config.storage === FILE_STORAGE.LOCAL) {
      const basePath = String(configJson.basePath ?? '');
      const fullPath = this.resolveLocalPath(basePath, filePath);
      try {
        return await fs.readFile(fullPath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          return null;
        }
        throw error;
      }
    }
    throw this.unsupportedStorage(config.storage);
  }

  /** 拼接文件访问地址，对齐 Java AbstractFileClient.formatFileUrl */
  formatUrl(config: infra_file_config, filePath: string): string {
    const configJson = parseConfigJson(config.config);
    const domain = String(configJson.domain ?? '').replace(/\/+$/, '');
    const encodedPath = filePath
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    return `${domain}/admin-api/infra/file/${config.id}/get/${encodedPath}`;
  }

  private resolveLocalPath(basePath: string, filePath: string): string {
    if (!basePath) {
      throw exception0(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code, '基础路径不能为空');
    }
    const base = path.resolve(basePath);
    const resolved = path.resolve(base, filePath);
    if (resolved !== base && !resolved.startsWith(base + path.sep)) {
      throw exception0(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code, '文件路径不正确');
    }
    return resolved;
  }

  private unsupportedStorage(storage: number) {
    return exception0(
      GlobalErrorCodeConstants.NOT_IMPLEMENTED.code,
      `暂不支持该存储器的文件操作（storage=${storage}），当前仅支持数据库与本地存储`,
    );
  }
}
