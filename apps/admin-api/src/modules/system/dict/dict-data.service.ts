import { Injectable } from '@nestjs/common';
import { Prisma, type system_dict_data } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { DictTypeService } from './dict-type.service';
import type { DictDataPageReqDto, DictDataSaveReqDto } from './dict-data.dto';

/**
 * 字典数据 Service，对应芋道 DictDataServiceImpl。
 */
@Injectable()
export class DictDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dictTypeService: DictTypeService,
  ) {}

  /** 创建字典数据 */
  async createDictData(reqVO: DictDataSaveReqDto): Promise<bigint> {
    await this.validateDictTypeExists(reqVO.dictType);
    await this.validateDictDataValueUnique(null, reqVO.dictType, reqVO.value);
    const created = await this.prisma.client.system_dict_data.create({
      data: {
        sort: reqVO.sort,
        label: reqVO.label,
        value: reqVO.value,
        dict_type: reqVO.dictType,
        status: reqVO.status,
        color_type: reqVO.colorType ?? null,
        css_class: reqVO.cssClass ?? null,
        remark: reqVO.remark ?? null,
      },
    });
    return created.id;
  }

  /** 修改字典数据 */
  async updateDictData(reqVO: DictDataSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateDictDataExists(id);
    await this.validateDictTypeExists(reqVO.dictType);
    await this.validateDictDataValueUnique(id, reqVO.dictType, reqVO.value);

    const data: Prisma.system_dict_dataUpdateManyMutationInput = {
      sort: reqVO.sort,
      label: reqVO.label,
      value: reqVO.value,
      dict_type: reqVO.dictType,
      status: reqVO.status,
      // cssClass 在 Java 侧配置了 FieldStrategy.ALWAYS，始终参与更新
      css_class: reqVO.cssClass ?? null,
      update_time: new Date(),
    };
    if (reqVO.colorType !== undefined && reqVO.colorType !== null) {
      data.color_type = reqVO.colorType;
    }
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_dict_data.updateMany({ where: { id: id! }, data });
  }

  /** 删除字典数据 */
  async deleteDictData(id: bigint): Promise<void> {
    await this.validateDictDataExists(id);
    await this.prisma.client.system_dict_data.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除字典数据 */
  async deleteDictDataList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_dict_data.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得字典数据分页 */
  async getDictDataPage(reqVO: DictDataPageReqDto): Promise<PageResult<system_dict_data>> {
    const where = this.buildDictDataWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_dict_data.count({ where }),
      this.prisma.client.system_dict_data.findMany({
        where,
        orderBy: [{ dict_type: 'desc' }, { sort: 'desc' }],
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部字典数据，用于导出 */
  async getDictDataListByFilters(reqVO: DictDataPageReqDto): Promise<system_dict_data[]> {
    return this.prisma.client.system_dict_data.findMany({
      where: this.buildDictDataWhere(reqVO),
      orderBy: [{ dict_type: 'desc' }, { sort: 'desc' }],
    });
  }

  /** 获得字典数据 */
  async getDictData(id: bigint): Promise<system_dict_data | null> {
    return this.prisma.client.system_dict_data.findFirst({ where: { id } });
  }

  /** 按状态与字典类型获得字典数据列表，排序规则：dictType 升序、sort 升序 */
  async getDictDataList(status: number | null, dictType: string | null): Promise<system_dict_data[]> {
    const list = await this.prisma.client.system_dict_data.findMany({
      where: {
        ...(status !== null ? { status } : {}),
        ...(dictType !== null ? { dict_type: dictType } : {}),
      },
    });
    return list.sort((a, b) => {
      if (a.dict_type !== b.dict_type) {
        return a.dict_type < b.dict_type ? -1 : 1;
      }
      return a.sort - b.sort;
    });
  }

  /** 获得开启状态的字典数据列表 */
  async getEnabledDictDataList(): Promise<system_dict_data[]> {
    return this.getDictDataList(CommonStatusEnum.ENABLE, null);
  }

  /** 校验字典数据是否存在 */
  async validateDictDataExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.DICT_DATA_NOT_EXISTS);
    }
    const dictData = await this.getDictData(id);
    if (!dictData) {
      throw exception(SystemErrorCodeConstants.DICT_DATA_NOT_EXISTS);
    }
  }

  private async validateDictTypeExists(type: string): Promise<void> {
    const dictType = await this.dictTypeService.getDictTypeByType(type);
    if (!dictType) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_NOT_EXISTS);
    }
    if (dictType.status !== CommonStatusEnum.ENABLE) {
      throw exception(SystemErrorCodeConstants.DICT_TYPE_NOT_ENABLE);
    }
  }

  private async validateDictDataValueUnique(
    id: bigint | null,
    dictType: string,
    value: string,
  ): Promise<void> {
    const dictData = await this.prisma.client.system_dict_data.findFirst({
      where: { dict_type: dictType, value },
    });
    if (dictData && (id === null || dictData.id !== id)) {
      throw exception(SystemErrorCodeConstants.DICT_DATA_VALUE_DUPLICATE);
    }
  }

  private buildDictDataWhere(reqVO: DictDataPageReqDto): Prisma.system_dict_dataWhereInput {
    const where: Prisma.system_dict_dataWhereInput = {};
    if (reqVO.label) {
      where.label = { contains: reqVO.label };
    }
    if (reqVO.dictType) {
      where.dict_type = reqVO.dictType;
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    return where;
  }
}
