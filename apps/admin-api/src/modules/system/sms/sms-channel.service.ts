import { Injectable } from '@nestjs/common';
import { Prisma, type system_sms_channel } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange } from '../utils/system.util';
import type { SmsChannelPageReqDto, SmsChannelSaveReqDto } from './sms-channel.dto';

/**
 * 短信渠道 Service，对应芋道 SmsChannelServiceImpl。
 */
@Injectable()
export class SmsChannelService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建短信渠道 */
  async createSmsChannel(reqVO: SmsChannelSaveReqDto): Promise<bigint> {
    const created = await this.prisma.client.system_sms_channel.create({
      data: {
        signature: reqVO.signature,
        code: reqVO.code,
        status: reqVO.status,
        remark: reqVO.remark ?? null,
        api_key: reqVO.apiKey,
        api_secret: reqVO.apiSecret ?? null,
        callback_url: reqVO.callbackUrl ?? null,
      },
    });
    return created.id;
  }

  /** 更新短信渠道 */
  async updateSmsChannel(reqVO: SmsChannelSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateSmsChannelExists(id);
    const data: Prisma.system_sms_channelUpdateManyMutationInput = {
      signature: reqVO.signature,
      code: reqVO.code,
      status: reqVO.status,
      api_key: reqVO.apiKey,
      update_time: new Date(),
    };
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    if (reqVO.apiSecret !== undefined && reqVO.apiSecret !== null) {
      data.api_secret = reqVO.apiSecret;
    }
    if (reqVO.callbackUrl !== undefined && reqVO.callbackUrl !== null) {
      data.callback_url = reqVO.callbackUrl;
    }
    await this.prisma.client.system_sms_channel.updateMany({ where: { id: id! }, data });
  }

  /** 删除短信渠道 */
  async deleteSmsChannel(id: bigint): Promise<void> {
    await this.validateSmsChannelExists(id);
    if ((await this.countTemplateByChannelId(id)) > 0) {
      throw exception(SystemErrorCodeConstants.SMS_CHANNEL_HAS_CHILDREN);
    }
    await this.prisma.client.system_sms_channel.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 批量删除短信渠道 */
  async deleteSmsChannelList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    for (const id of ids) {
      if ((await this.countTemplateByChannelId(id)) > 0) {
        throw exception(SystemErrorCodeConstants.SMS_CHANNEL_HAS_CHILDREN);
      }
    }
    await this.prisma.client.system_sms_channel.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
  }

  /** 获得短信渠道 */
  async getSmsChannel(id: bigint): Promise<system_sms_channel | null> {
    return this.prisma.client.system_sms_channel.findFirst({ where: { id } });
  }

  /** 获得短信渠道分页 */
  async getSmsChannelPage(
    reqVO: SmsChannelPageReqDto,
  ): Promise<PageResult<system_sms_channel>> {
    const where: Prisma.system_sms_channelWhereInput = {};
    if (reqVO.signature) {
      where.signature = { contains: reqVO.signature };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_sms_channel.count({ where }),
      this.prisma.client.system_sms_channel.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得全部短信渠道列表（包含禁用） */
  async getSmsChannelList(): Promise<system_sms_channel[]> {
    return this.prisma.client.system_sms_channel.findMany({ orderBy: { id: 'asc' } });
  }

  private async validateSmsChannelExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.SMS_CHANNEL_NOT_EXISTS);
    }
    const channel = await this.getSmsChannel(id);
    if (!channel) {
      throw exception(SystemErrorCodeConstants.SMS_CHANNEL_NOT_EXISTS);
    }
  }

  private async countTemplateByChannelId(channelId: bigint): Promise<number> {
    return this.prisma.client.system_sms_template.count({
      where: { channel_id: channelId },
    });
  }
}
