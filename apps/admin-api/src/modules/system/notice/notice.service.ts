import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type system_notice } from '@prisma/client';

import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RealtimeService, type RealtimeTransport } from '../../../framework/realtime/realtime.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import type { NoticePageReqDto, NoticeSaveReqDto } from './notice.dto';

const TRANSPORT_WEBSOCKET = 'WEBSOCKET';
const TRANSPORT_SSE = 'SSE';

/**
 * 通知公告 Service，对应芋道 NoticeServiceImpl。
 */
@Injectable()
export class NoticeService {
  private readonly logger = new Logger(NoticeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** 创建通知公告 */
  async createNotice(reqVO: NoticeSaveReqDto): Promise<bigint> {
    const created = await this.prisma.client.system_notice.create({
      data: {
        title: reqVO.title,
        type: reqVO.type,
        content: reqVO.content ?? '',
        status: reqVO.status ?? 0,
      },
    });
    return created.id;
  }

  /** 修改通知公告 */
  async updateNotice(reqVO: NoticeSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateNoticeExists(id);

    const data: Prisma.system_noticeUpdateManyMutationInput = {
      title: reqVO.title,
      type: reqVO.type,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里保持一致
    if (reqVO.content !== undefined && reqVO.content !== null) {
      data.content = reqVO.content;
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      data.status = reqVO.status;
    }
    await this.prisma.client.system_notice.updateMany({ where: { id: id! }, data });
  }

  /** 删除通知公告 */
  async deleteNotice(id: bigint): Promise<void> {
    await this.validateNoticeExists(id);
    await this.prisma.client.system_notice.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除通知公告 */
  async deleteNoticeList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_notice.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得通知公告分页 */
  async getNoticePage(reqVO: NoticePageReqDto): Promise<PageResult<system_notice>> {
    const where: Prisma.system_noticeWhereInput = {};
    if (reqVO.title) {
      where.title = { contains: reqVO.title };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_notice.count({ where }),
      this.prisma.client.system_notice.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得通知公告 */
  async getNotice(id: bigint): Promise<system_notice | null> {
    return this.prisma.client.system_notice.findFirst({ where: { id } });
  }

  /**
   * 推送通知公告。对应芋道通过 WebSocket / SSE 向在线管理员发送 notice-push 消息。
   * 没有在线会话时只记录日志，与 Java 端一致保持无副作用。
   */
  async pushNotice(id: bigint, transport: string): Promise<void> {
    const notice = await this.getNotice(id);
    if (!notice) {
      throw exception0(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR.code, '公告不能为空');
    }
    if (transport !== TRANSPORT_SSE && transport !== TRANSPORT_WEBSOCKET) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '推送方式必须是 WEBSOCKET 或 SSE',
      );
    }
    const targetTransport: RealtimeTransport = transport === TRANSPORT_SSE ? 'SSE' : 'WEBSOCKET';
    const content = JSON.stringify({
      id: Number(notice.id),
      title: notice.title,
      type: notice.type,
      content: notice.content,
      createTime: notice.create_time.getTime(),
    });
    const delivered = this.realtime.broadcast('notice-push', content, {
      transport: targetTransport,
      userType: UserTypeEnum.ADMIN,
    });
    this.logger.log(
      `[pushNotice][公告(${notice.id}) 已通过 ${targetTransport} 推送给 ${delivered} 个在线会话]`,
    );
  }

  private async validateNoticeExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.NOTICE_NOT_FOUND);
    }
    const notice = await this.getNotice(id);
    if (!notice) {
      throw exception(SystemErrorCodeConstants.NOTICE_NOT_FOUND);
    }
  }
}
