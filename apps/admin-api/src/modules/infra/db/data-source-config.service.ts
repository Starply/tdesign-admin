import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient, type infra_data_source_config } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import type { DataSourceConfigSaveReqDto } from './data-source-config.dto';

/** 主数据源编号，对应芋道 DataSourceConfigDO.ID_MASTER */
export const MASTER_DATA_SOURCE_ID = 0n;

/** 数据源配置响应结构 */
export interface DataSourceConfigView {
  id: bigint;
  name: string;
  url: string;
  username: string;
  createTime: Date | null;
}

/**
 * 数据源配置 Service，对应芋道 DataSourceConfigServiceImpl。
 */
@Injectable()
export class DataSourceConfigService {
  private readonly logger = new Logger(DataSourceConfigService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** 创建数据源配置 */
  async createDataSourceConfig(reqVO: DataSourceConfigSaveReqDto): Promise<bigint> {
    const config = {
      name: reqVO.name ?? '',
      url: reqVO.url ?? '',
      username: reqVO.username ?? '',
      password: reqVO.password ?? '',
    };
    await this.validateConnectionOK(config);
    const created = await this.prisma.client.infra_data_source_config.create({
      data: config,
    });
    return created.id;
  }

  /** 修改数据源配置 */
  async updateDataSourceConfig(reqVO: DataSourceConfigSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    const existing = await this.validateDataSourceConfigExists(id);
    // 前端不回显密码，密码为空时沿用原密码
    const password =
      reqVO.password !== undefined && reqVO.password !== null && reqVO.password !== ''
        ? reqVO.password
        : existing!.password;
    const config = {
      name: reqVO.name ?? '',
      url: reqVO.url ?? '',
      username: reqVO.username ?? '',
      password,
    };
    await this.validateConnectionOK(config);
    await this.prisma.client.infra_data_source_config.updateMany({
      where: { id: existing!.id },
      data: { ...config, update_time: new Date() },
    });
  }

  /** 删除数据源配置 */
  async deleteDataSourceConfig(id: bigint): Promise<void> {
    await this.validateDataSourceConfigExists(id);
    await this.prisma.client.infra_data_source_config.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除数据源配置 */
  async deleteDataSourceConfigList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.infra_data_source_config.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得数据源配置；id 为 0 时返回主数据源 */
  async getDataSourceConfig(id: bigint): Promise<DataSourceConfigView | null> {
    if (id === MASTER_DATA_SOURCE_ID) {
      return this.buildMasterDataSourceConfig();
    }
    const config = await this.prisma.client.infra_data_source_config.findFirst({
      where: { id },
    });
    return config ? this.toView(config) : null;
  }

  /** 获得指定数据源对应的 Prisma 连接 URL；不存在时返回 null */
  async getPrismaDatasourceUrl(id: bigint): Promise<string | null> {
    if (id === MASTER_DATA_SOURCE_ID) {
      return process.env.DATABASE_URL ?? null;
    }
    const config = await this.prisma.client.infra_data_source_config.findFirst({
      where: { id },
    });
    if (!config) {
      return null;
    }
    return this.toPrismaDatasourceUrl(config);
  }

  /** 获得数据源配置列表（含主数据源） */
  async getDataSourceConfigList(): Promise<DataSourceConfigView[]> {
    const list = await this.prisma.client.infra_data_source_config.findMany({
      orderBy: { id: 'asc' },
    });
    return [await this.buildMasterDataSourceConfig(), ...list.map((item) => this.toView(item))];
  }

  private toView(config: infra_data_source_config): DataSourceConfigView {
    return {
      id: config.id,
      name: config.name,
      url: config.url,
      username: config.username,
      createTime: config.create_time,
    };
  }

  private async validateDataSourceConfigExists(
    id: bigint | null,
  ): Promise<infra_data_source_config> {
    if (id === null) {
      throw exception(InfraErrorCodeConstants.DATA_SOURCE_CONFIG_NOT_EXISTS);
    }
    const config = await this.prisma.client.infra_data_source_config.findFirst({
      where: { id },
    });
    if (!config) {
      throw exception(InfraErrorCodeConstants.DATA_SOURCE_CONFIG_NOT_EXISTS);
    }
    return config;
  }

  /** 解析环境中的 DATABASE_URL，构建主数据源配置 */
  private async buildMasterDataSourceConfig(): Promise<DataSourceConfigView> {
    const databaseUrl = process.env.DATABASE_URL ?? '';
    try {
      const url = new URL(databaseUrl);
      const host = url.hostname;
      const port = url.port || '3306';
      const database = url.pathname.replace(/^\/+/, '');
      return {
        id: MASTER_DATA_SOURCE_ID,
        name: 'master',
        url: `jdbc:mysql://${host}:${port}/${database}`,
        username: decodeURIComponent(url.username),
        createTime: null,
      };
    } catch {
      return {
        id: MASTER_DATA_SOURCE_ID,
        name: 'master',
        url: databaseUrl,
        username: '',
        createTime: null,
      };
    }
  }

  /** 校验 JDBC 数据源是否可以真实连接 */
  private async validateConnectionOK(config: {
    url: string;
    username: string;
    password: string;
  }): Promise<void> {
    const datasourceUrl = this.toPrismaDatasourceUrl(config);
    if (!datasourceUrl) {
      throw exception(InfraErrorCodeConstants.DATA_SOURCE_CONFIG_NOT_OK);
    }
    const client = new PrismaClient({ datasourceUrl });
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        client.$queryRawUnsafe('SELECT 1'),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('连接超时')), 5000);
        }),
      ]);
    } catch (error) {
      this.logger.warn(
        `[validateConnectionOK][数据源连接失败：${error instanceof Error ? error.message : String(error)}]`,
      );
      throw exception(InfraErrorCodeConstants.DATA_SOURCE_CONFIG_NOT_OK);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
      await client.$disconnect().catch(() => undefined);
    }
  }

  /** 将 jdbc:mysql://host:port/db 转换为 Prisma 可用的 mysql://user:pass@host:port/db */
  private toPrismaDatasourceUrl(config: {
    url: string;
    username: string;
    password: string;
  }): string | null {
    const matched = /^jdbc:mysql:\/\/([^/?]+)\/([^?]+)/i.exec(config.url.trim());
    if (!matched) {
      return null;
    }
    const hostPort = matched[1].includes(':') ? matched[1] : `${matched[1]}:3306`;
    const database = matched[2];
    const username = encodeURIComponent(config.username);
    const password = encodeURIComponent(config.password);
    return `mysql://${username}:${password}@${hostPort}/${database}`;
  }
}
