import { Injectable } from '@nestjs/common';
import { Prisma, type system_post } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import type { PostPageReqDto, PostSaveReqDto } from './post.dto';

/**
 * 岗位 Service，对应芋道 PostServiceImpl。
 */
@Injectable()
export class PostService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建岗位 */
  async createPost(reqVO: PostSaveReqDto): Promise<bigint> {
    await this.validatePostForCreateOrUpdate(null, reqVO.name, reqVO.code);
    const created = await this.prisma.client.system_post.create({
      data: {
        name: reqVO.name,
        code: reqVO.code,
        sort: reqVO.sort,
        status: reqVO.status ?? CommonStatusEnum.ENABLE,
        remark: reqVO.remark ?? null,
      },
    });
    return created.id;
  }

  /** 修改岗位 */
  async updatePost(reqVO: PostSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validatePostForCreateOrUpdate(id, reqVO.name, reqVO.code);

    const data: Prisma.system_postUpdateManyMutationInput = {
      name: reqVO.name,
      code: reqVO.code,
      sort: reqVO.sort,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.status !== undefined && reqVO.status !== null) {
      data.status = reqVO.status;
    }
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_post.updateMany({ where: { id: id! }, data });
  }

  /** 删除岗位 */
  async deletePost(id: bigint): Promise<void> {
    await this.validatePostExistsOrThrow(id);
    await this.prisma.client.system_post.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除岗位 */
  async deletePostList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_post.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得岗位 */
  async getPost(id: bigint): Promise<system_post | null> {
    return this.prisma.client.system_post.findFirst({ where: { id } });
  }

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

  /** 获得岗位分页 */
  async getPostPage(reqVO: PostPageReqDto): Promise<PageResult<system_post>> {
    const where = this.buildPostWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_post.count({ where }),
      this.prisma.client.system_post.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部岗位，用于导出 */
  async getPostListByFilters(reqVO: PostPageReqDto): Promise<system_post[]> {
    const where = this.buildPostWhere(reqVO);
    return this.prisma.client.system_post.findMany({
      where,
      orderBy: { id: 'desc' },
    });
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

  private async validatePostForCreateOrUpdate(
    id: bigint | null,
    name: string,
    code: string,
  ): Promise<void> {
    // 校验自己存在
    if (id !== null) {
      await this.validatePostExistsOrThrow(id);
    }
    // 校验岗位名的唯一性
    const namePost = await this.prisma.client.system_post.findFirst({ where: { name } });
    if (namePost && (id === null || namePost.id !== id)) {
      throw exception(SystemErrorCodeConstants.POST_NAME_DUPLICATE);
    }
    // 校验岗位编码的唯一性
    const codePost = await this.prisma.client.system_post.findFirst({ where: { code } });
    if (codePost && (id === null || codePost.id !== id)) {
      throw exception(SystemErrorCodeConstants.POST_CODE_DUPLICATE);
    }
  }

  private async validatePostExistsOrThrow(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.POST_NOT_FOUND);
    }
    const post = await this.getPost(id);
    if (!post) {
      throw exception(SystemErrorCodeConstants.POST_NOT_FOUND);
    }
  }

  private buildPostWhere(reqVO: PostPageReqDto): Prisma.system_postWhereInput {
    const where: Prisma.system_postWhereInput = {};
    if (reqVO.code) {
      where.code = { contains: reqVO.code };
    }
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    return where;
  }
}
