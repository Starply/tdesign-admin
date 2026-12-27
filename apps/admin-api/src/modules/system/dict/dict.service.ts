import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../framework/prisma/prisma.service';

/**
 * 字典 Service，提供最基础的字典数据查询，用于导出等场景的字典标签转换。
 * 字典管理 CRUD 随后续批次补齐。
 */
@Injectable()
export class DictService {
  constructor(private readonly prisma: PrismaService) {}

  /** 按字典类型获得字典数据项，按 sort 升序 */
  async getDictDataListByType(dictType: string) {
    return this.prisma.client.system_dict_data.findMany({
      where: { dict_type: dictType },
      orderBy: { sort: 'asc' },
    });
  }

  /** 获得字典值到标签的映射，key 为字典值字符串 */
  async getDictLabelMap(dictType: string): Promise<Map<string, string>> {
    const list = await this.getDictDataListByType(dictType);
    return new Map(list.map((item) => [item.value, item.label]));
  }
}
