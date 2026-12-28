import { Injectable } from '@nestjs/common';
import { Prisma, type system_social_user } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange } from '../utils/system.util';
import type { SocialUserPageReqDto } from './social-user.dto';

/**
 * 社交用户 Service，对应芋道 SocialUserServiceImpl。
 */
@Injectable()
export class SocialUserService {
  constructor(private readonly prisma: PrismaService) {}

  /** 获得社交用户分页 */
  async getSocialUserPage(
    reqVO: SocialUserPageReqDto,
  ): Promise<PageResult<system_social_user>> {
    const where: Prisma.system_social_userWhereInput = {};
    if (reqVO.type !== undefined && reqVO.type !== null) {
      where.type = reqVO.type;
    }
    if (reqVO.nickname) {
      where.nickname = { contains: reqVO.nickname };
    }
    if (reqVO.openid) {
      where.openid = { contains: reqVO.openid };
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_social_user.count({ where }),
      this.prisma.client.system_social_user.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得社交用户 */
  async getSocialUser(id: bigint): Promise<system_social_user | null> {
    return this.prisma.client.system_social_user.findFirst({ where: { id } });
  }

  /** 获得用户绑定的社交用户列表 */
  async getSocialUserList(userId: bigint, userType: number): Promise<system_social_user[]> {
    const binds = await this.prisma.client.system_social_user_bind.findMany({
      where: { user_id: userId, user_type: userType },
    });
    if (binds.length === 0) {
      return [];
    }
    const socialUserIds = [...new Set(binds.map((bind) => bind.social_user_id.toString()))].map(
      (id) => BigInt(id),
    );
    return this.prisma.client.system_social_user.findMany({
      where: { id: { in: socialUserIds } },
    });
  }

  /**
   * 社交绑定。对应芋道 SocialUserServiceImpl#bindSocialUser。
   * 完整流程需要调用第三方平台（JustAuth）换取用户信息；Nest 端未接入第三方 SDK，
   * 仅支持命中本地已缓存的社交用户（type + code + state），否则返回授权失败。
   */
  async bindSocialUser(
    userId: bigint,
    userType: number,
    socialType: number,
    code: string,
    state: string | undefined,
  ): Promise<void> {
    const socialUser = await this.prisma.client.system_social_user.findFirst({
      where: { type: socialType, code, state: state ?? '' },
    });
    if (!socialUser) {
      throw exception(
        SystemErrorCodeConstants.SOCIAL_USER_AUTH_FAILURE,
        '第三方登录未配置',
      );
    }
    // 社交用户可能之前绑定过别的用户，先解绑
    await this.prisma.client.system_social_user_bind.updateMany({
      where: { user_type: userType, social_user_id: socialUser.id },
      data: { deleted: true, update_time: new Date() },
    });
    // 用户可能之前已经绑定过该社交类型，先解绑
    await this.prisma.client.system_social_user_bind.updateMany({
      where: { user_type: userType, user_id: userId, social_type: socialUser.type },
      data: { deleted: true, update_time: new Date() },
    });
    await this.prisma.client.system_social_user_bind.create({
      data: {
        user_id: userId,
        user_type: userType,
        social_type: socialUser.type,
        social_user_id: socialUser.id,
      },
    });
  }

  /** 按授权码获得社交用户及绑定的用户编号，对应芋道 SocialUserServiceImpl#getSocialUserByCode */
  async getSocialUserByCode(
    userType: number,
    socialType: number,
    code: string,
    state: string,
  ): Promise<{ socialUser: system_social_user; userId: bigint | null } | null> {
    const socialUser = await this.prisma.client.system_social_user.findFirst({
      where: { type: socialType, code, state },
    });
    if (!socialUser) {
      return null;
    }
    const bind = await this.prisma.client.system_social_user_bind.findFirst({
      where: { user_type: userType, social_user_id: socialUser.id },
    });
    return { socialUser, userId: bind ? bind.user_id : null };
  }

  /** 取消社交绑定 */
  async unbindSocialUser(
    userId: bigint,
    userType: number,
    socialType: number,
    openid: string,
  ): Promise<void> {
    const socialUser = await this.prisma.client.system_social_user.findFirst({
      where: { type: socialType, openid },
    });
    if (!socialUser) {
      throw exception(SystemErrorCodeConstants.SOCIAL_USER_NOT_FOUND);
    }
    await this.prisma.client.system_social_user_bind.updateMany({
      where: { user_type: userType, user_id: userId, social_type: socialUser.type },
      data: { deleted: true, update_time: new Date() },
    });
  }
}
