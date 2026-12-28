import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type system_notify_message,
  type system_notify_template,
} from '@prisma/client';

import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { parseDateTimeRange } from '../utils/system.util';
import type {
  NotifyMessageMyPageReqDto,
  NotifyMessagePageReqDto,
} from './notify-message.dto';

/**
 * 站内信消息 Service，对应芋道 NotifyMessageServiceImpl。
 */
@Injectable()
export class NotifyMessageService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建站内信消息 */
  async createNotifyMessage(
    userId: bigint,
    userType: number,
    template: system_notify_template,
    templateContent: string,
    templateParams: Record<string, unknown> | null,
  ): Promise<bigint> {
    const created = await this.prisma.client.system_notify_message.create({
      data: {
        user_id: userId,
        user_type: userType,
        template_id: template.id,
        template_code: template.code,
        template_type: template.type,
        template_nickname: template.nickname,
        template_content: templateContent,
        template_params: JSON.stringify(templateParams ?? {}),
        read_status: false,
        read_time: null,
      },
    });
    return created.id;
  }

  /** 获得站内信分页（管理端） */
  async getNotifyMessagePage(
    reqVO: NotifyMessagePageReqDto,
  ): Promise<PageResult<system_notify_message>> {
    const where: Prisma.system_notify_messageWhereInput = {};
    if (reqVO.userId !== undefined && reqVO.userId !== null) {
      where.user_id = BigInt(reqVO.userId);
    }
    if (reqVO.userType !== undefined && reqVO.userType !== null) {
      where.user_type = reqVO.userType;
    }
    if (reqVO.templateCode) {
      where.template_code = { contains: reqVO.templateCode };
    }
    if (reqVO.templateType !== undefined && reqVO.templateType !== null) {
      where.template_type = reqVO.templateType;
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_notify_message.count({ where }),
      this.prisma.client.system_notify_message.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得我的站内信分页 */
  async getMyNotifyMessagePage(
    reqVO: NotifyMessageMyPageReqDto,
    userId: bigint,
    userType: number,
  ): Promise<PageResult<system_notify_message>> {
    const where: Prisma.system_notify_messageWhereInput = {
      user_id: userId,
      user_type: userType,
    };
    if (reqVO.readStatus !== undefined && reqVO.readStatus !== null) {
      where.read_status = reqVO.readStatus === true || reqVO.readStatus === 'true';
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_notify_message.count({ where }),
      this.prisma.client.system_notify_message.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得站内信 */
  async getNotifyMessage(id: bigint): Promise<system_notify_message | null> {
    return this.prisma.client.system_notify_message.findFirst({ where: { id } });
  }

  /** 获得未读站内信列表 */
  async getUnreadNotifyMessageList(
    userId: bigint,
    userType: number,
    size: number,
  ): Promise<system_notify_message[]> {
    return this.prisma.client.system_notify_message.findMany({
      where: { user_id: userId, user_type: userType, read_status: false },
      orderBy: { id: 'desc' },
      take: Math.max(0, size),
    });
  }

  /** 获得未读站内信数量 */
  async getUnreadNotifyMessageCount(userId: bigint, userType: number): Promise<number> {
    return this.prisma.client.system_notify_message.count({
      where: { user_id: userId, user_type: userType, read_status: false },
    });
  }

  /** 标记指定站内信为已读 */
  async updateNotifyMessageRead(
    ids: bigint[],
    userId: bigint,
    userType: number,
  ): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }
    const now = new Date();
    const result = await this.prisma.client.system_notify_message.updateMany({
      where: {
        id: { in: ids },
        user_id: userId,
        user_type: userType,
        read_status: false,
      },
      data: { read_status: true, read_time: now, update_time: now },
    });
    return result.count;
  }

  /** 标记当前用户全部站内信为已读 */
  async updateAllNotifyMessageRead(userId: bigint, userType: number): Promise<number> {
    const now = new Date();
    const result = await this.prisma.client.system_notify_message.updateMany({
      where: { user_id: userId, user_type: userType, read_status: false },
      data: { read_status: true, read_time: now, update_time: now },
    });
    return result.count;
  }
}
