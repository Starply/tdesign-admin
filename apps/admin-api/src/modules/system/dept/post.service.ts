import { Injectable } from '@nestjs/common';
import type { system_post } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';

/**
 * 岗位 Service，对应芋道 PostServiceImpl。
 * 当前批次提供用户页面依赖的岗位查询与校验能力，岗位 CRUD 随后续批次补齐。
 */
@Injectable()
export class PostService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得岗位列表，支持按编号与状态筛选 */
  async getPostList(ids: bigint[] | null, statuses: number[] | null): Promise<system_post[]> {
    return this.prisma.client.system_post.findMany({
      where: {
        ...(ids && ids.length > 0 ? { id: { in: ids } } : {}),
        ...(statuses && statuses.length > 0 ? { status: { in: statuses } } : {}),
      },
      orderBy: { id: 'asc' },
    });
  }

  /** 获得开启状态的岗位列表，按 sort 升序 */
  async getSimplePostList(): Promise<system_post[]> {
    const list = await this.getPostList(null, [CommonStatusEnum.ENABLE]);
    return [...list].sort((a, b) => a.sort - b.sort);
  }

  /** 校验岗位们是否存在且处于开启状态 */
  async validatePostList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const posts = await this.getPostList(ids, null);
    const postMap = new Map(posts.map((post) => [post.id.toString(), post]));
    for (const id of ids) {
      const post = postMap.get(id.toString());
      if (!post) {
        throw exception(SystemErrorCodeConstants.POST_NOT_FOUND);
      }
      if (post.status !== CommonStatusEnum.ENABLE) {
        throw exception(SystemErrorCodeConstants.POST_NOT_ENABLE, post.name);
      }
    }
  }
}
