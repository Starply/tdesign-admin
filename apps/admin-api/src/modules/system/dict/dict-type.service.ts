import { Injectable } from '@nestjs/common';
import { Prisma, type system_dict_type } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange } from '../utils/system.util';
import type { DictTypePageReqDto, DictTypeSaveReqDto } from './dict-type.dto';

/** 芋道 LocalDateTimeUtils.EMPTY：1970-01-01 00:00:00，用于避免唯一索引 null 冲突 */
const EMPTY_DELETED_TIME = new Date(Date.UTC(1970, 0, 1, 0, 0, 0) - 8 * 60 * 60 * 1000);

/**
 * 字典类型 Service，对应芋道 DictTypeServiceImpl。
 */
@Injectable()
export class DictTypeService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建字典类型 */
  async createDictType(reqVO: DictTypeSaveReqDto): Promise<bigint> {
    await this.validateDictTypeNameUnique(null, reqVO.name);
    await this.validateDictTypeUnique(null, reqVO.type);
    const created = await this.prisma.client.system_dict_type.create({
      data: {
        name: reqVO.name,
        type: reqVO.type,
        status: reqVO.status,
        remark: reqVO.remark ?? null,
        deleted_time: EMPTY_DELETED_TIME,
      },
    });
    return created.id;
  }

  /** 修改字典类型 */
  async updateDictType(reqVO: DictTypeSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateDictTypeExists(id);
    await this.validateDictTypeNameUnique(id, reqVO.name);
    await this.validateDictTypeUnique(id, reqVO.type);

    const data: Prisma.system_dict_typeUpdateManyMutationInput = {
      name: reqVO.name,
      type: reqVO.type,
      status: reqVO.status,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_dict_type.updateMany({ where: { id: id! }, data });
  }

  /** 删除字典类型 */
  async deleteDictType(id: bigint): Promise<void> {
    const dictType = await this.validateDictTypeExists(id);
    if ((await this.countDictDataByType(dictType!.type)) > 0) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_HAS_CHILDREN);
    }
    await this.prisma.client.system_dict_type.updateMany({
      where: { id },
      data: { deleted: true, deleted_time: new Date(), update_time: new Date() },
    });
  }

  /** 批量删除字典类型 */
  async deleteDictTypeList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const dictTypes = await this.prisma.client.system_dict_type.findMany({
      where: { id: { in: ids } },
    });
    for (const dictType of dictTypes) {
      if ((await this.countDictDataByType(dictType.type)) > 0) {
        throw exception(SystemErrorCodeConstants.DICT_TYPE_HAS_CHILDREN);
      }
    }
    const now = new Date();
    await this.prisma.client.system_dict_type.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, deleted_time: now, update_time: now },
    });
  }

  /** 获得字典类型分页 */
  async getDictTypePage(reqVO: DictTypePageReqDto): Promise<PageResult<system_dict_type>> {
    const where = this.buildDictTypeWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_dict_type.count({ where }),
      this.prisma.client.system_dict_type.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部字典类型，用于导出 */
  async getDictTypeListByFilters(reqVO: DictTypePageReqDto): Promise<system_dict_type[]> {
    return this.prisma.client.system_dict_type.findMany({
      where: this.buildDictTypeWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 获得字典类型 */
  async getDictType(id: bigint): Promise<system_dict_type | null> {
    return this.prisma.client.system_dict_type.findFirst({ where: { id } });
  }

  /** 按字典类型标识获得字典类型 */
  async getDictTypeByType(type: string): Promise<system_dict_type | null> {
    return this.prisma.client.system_dict_type.findFirst({ where: { type } });
  }

  /** 获得全部字典类型列表（含开启与禁用） */
  async getDictTypeList(): Promise<system_dict_type[]> {
    return this.prisma.client.system_dict_type.findMany({ orderBy: { id: 'asc' } });
  }

  /** 校验字典类型是否存在 */
  async validateDictTypeExists(id: bigint | null): Promise<system_dict_type | null> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_NOT_EXISTS);
    }
    const dictType = await this.getDictType(id);
    if (!dictType) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_NOT_EXISTS);
    }
    return dictType;
  }

  private async validateDictTypeNameUnique(id: bigint | null, name: string): Promise<void> {
    const dictType = await this.prisma.client.system_dict_type.findFirst({ where: { name } });
    if (dictType && (id === null || dictType.id !== id)) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_NAME_DUPLICATE);
    }
  }

  private async validateDictTypeUnique(id: bigint | null, type: string): Promise<void> {
    if (!type) {
      return;
    }
    const dictType = await this.prisma.client.system_dict_type.findFirst({ where: { type } });
    if (dictType && (id === null || dictType.id !== id)) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_TYPE_DUPLICATE);
    }
  }

  private async countDictDataByType(dictType: string): Promise<number> {
    return this.prisma.client.system_dict_data.count({ where: { dict_type: dictType } });
  }

  private buildDictTypeWhere(reqVO: DictTypePageReqDto): Prisma.system_dict_typeWhereInput {
    const where: Prisma.system_dict_typeWhereInput = {};
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.type) {
      where.type = { contains: reqVO.type };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    return where;
  }
}
