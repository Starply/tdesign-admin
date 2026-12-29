import { Injectable } from '@nestjs/common';
import { Prisma, type infra_config } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';
import { parseDateTimeRange } from '../../system/utils/system.util';
import type { ConfigPageReqDto, ConfigSaveReqDto } from './config.dto';

/** 参数类型：系统内置 */
const CONFIG_TYPE_SYSTEM = 1;
/** 参数类型：自定义 */
const CONFIG_TYPE_CUSTOM = 2;

/**
 * 参数配置 Service，对应芋道 ConfigServiceImpl。
 */
@Injectable()
export class ConfigService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建参数配置 */
  async createConfig(reqVO: ConfigSaveReqDto): Promise<bigint> {
    await this.validateConfigKeyUnique(null, reqVO.key);
    const created = await this.prisma.client.infra_config.create({
      data: {
        category: reqVO.category ?? '',
        type: CONFIG_TYPE_CUSTOM,
        name: reqVO.name,
        config_key: reqVO.key,
        value: reqVO.value,
        visible: reqVO.visible ?? true,
        remark: reqVO.remark ?? null,
      },
    });
    return created.id;
  }

  /** 修改参数配置 */
  async updateConfig(reqVO: ConfigSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    const existing = await this.validateConfigExists(id);
    await this.validateConfigKeyUnique(id, reqVO.key);

    const data: Prisma.infra_configUpdateManyMutationInput = {
      name: reqVO.name,
      config_key: reqVO.key,
      value: reqVO.value,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.category !== undefined && reqVO.category !== null) {
      data.category = reqVO.category;
    }
    if (reqVO.visible !== undefined && reqVO.visible !== null) {
      data.visible = reqVO.visible;
    }
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.infra_config.updateMany({ where: { id: existing!.id }, data });
  }

  /** 删除参数配置 */
  async deleteConfig(id: bigint): Promise<void> {
    const config = await this.validateConfigExists(id);
    if (config!.type === CONFIG_TYPE_SYSTEM) {
      throw exception(InfraErrorCodeConstants.CONFIG_CAN_NOT_DELETE_SYSTEM_TYPE);
    }
    await this.prisma.client.infra_config.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除参数配置 */
  async deleteConfigList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const configs = await this.prisma.client.infra_config.findMany({
      where: { id: { in: ids } },
    });
    if (configs.some((config) => config.type === CONFIG_TYPE_SYSTEM)) {
      throw exception(InfraErrorCodeConstants.CONFIG_CAN_NOT_DELETE_SYSTEM_TYPE);
    }
    await this.prisma.client.infra_config.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得参数配置 */
  async getConfig(id: bigint): Promise<infra_config | null> {
    return this.prisma.client.infra_config.findFirst({ where: { id } });
  }

  /** 按参数键名获得参数配置 */
  async getConfigByKey(key: string): Promise<infra_config | null> {
    return this.prisma.client.infra_config.findFirst({ where: { config_key: key } });
  }

  /** 获得参数配置分页 */
  async getConfigPage(reqVO: ConfigPageReqDto): Promise<PageResult<infra_config>> {
    const where = this.buildConfigWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.infra_config.count({ where }),
      this.prisma.client.infra_config.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部参数配置，用于导出 */
  async getConfigListByFilters(reqVO: ConfigPageReqDto): Promise<infra_config[]> {
    return this.prisma.client.infra_config.findMany({
      where: this.buildConfigWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  private async validateConfigExists(id: bigint | null): Promise<infra_config> {
    if (id === null) {
      throw exception(InfraErrorCodeConstants.CONFIG_NOT_EXISTS);
    }
    const config = await this.getConfig(id);
    if (!config) {
      throw exception(InfraErrorCodeConstants.CONFIG_NOT_EXISTS);
    }
    return config;
  }

  private async validateConfigKeyUnique(id: bigint | null, key: string): Promise<void> {
    const config = await this.prisma.client.infra_config.findFirst({
      where: { config_key: key },
    });
    if (config && (id === null || config.id !== id)) {
      throw exception(InfraErrorCodeConstants.CONFIG_KEY_DUPLICATE);
    }
  }

  private buildConfigWhere(reqVO: ConfigPageReqDto): Prisma.infra_configWhereInput {
    const where: Prisma.infra_configWhereInput = {};
    if (reqVO.category) {
      where.category = { contains: reqVO.category };
    }
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.key) {
      where.config_key = { contains: reqVO.key };
    }
    if (reqVO.type !== undefined && reqVO.type !== null) {
      where.type = reqVO.type;
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    return where;
  }
}
