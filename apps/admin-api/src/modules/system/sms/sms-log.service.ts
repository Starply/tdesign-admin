import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type system_sms_log,
  type system_sms_template,
} from '@prisma/client';

import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { SmsReceiveStatusEnum, SmsSendStatusEnum } from '../enums/system.enums';
import { parseDateTimeRange } from '../utils/system.util';
import type { SmsLogPageReqDto } from './sms-log.dto';

/**
 * 短信日志 Service，对应芋道 SmsLogServiceImpl。
 */
@Injectable()
export class SmsLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建短信发送日志 */
  async createSmsLog(
    mobile: string,
    userId: bigint | null,
    userType: number | null,
    isSend: boolean,
    template: system_sms_template,
    templateContent: string,
    templateParams: Record<string, unknown>,
  ): Promise<bigint> {
    const created = await this.prisma.client.system_sms_log.create({
      data: {
        channel_id: template.channel_id,
        channel_code: template.channel_code,
        template_id: template.id,
        template_code: template.code,
        template_type: template.type,
        template_content: templateContent,
        template_params: JSON.stringify(templateParams ?? {}),
        api_template_id: template.api_template_id,
        mobile,
        user_id: userId,
        user_type: userType,
        send_status: isSend ? SmsSendStatusEnum.INIT : SmsSendStatusEnum.IGNORE,
        receive_status: SmsReceiveStatusEnum.INIT,
      },
    });
    return created.id;
  }

  /** 获得短信日志分页 */
  async getSmsLogPage(reqVO: SmsLogPageReqDto): Promise<PageResult<system_sms_log>> {
    const where = this.buildSmsLogWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_sms_log.count({ where }),
      this.prisma.client.system_sms_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部短信日志，用于导出 */
  async getSmsLogListByFilters(reqVO: SmsLogPageReqDto): Promise<system_sms_log[]> {
    return this.prisma.client.system_sms_log.findMany({
      where: this.buildSmsLogWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 获得短信日志 */
  async getSmsLog(id: bigint): Promise<system_sms_log | null> {
    return this.prisma.client.system_sms_log.findFirst({ where: { id } });
  }

  private buildSmsLogWhere(reqVO: SmsLogPageReqDto): Prisma.system_sms_logWhereInput {
    const where: Prisma.system_sms_logWhereInput = {};
    if (reqVO.channelId !== undefined && reqVO.channelId !== null) {
      where.channel_id = BigInt(reqVO.channelId);
    }
    if (reqVO.templateId !== undefined && reqVO.templateId !== null) {
      where.template_id = BigInt(reqVO.templateId);
    }
    if (reqVO.mobile) {
      where.mobile = { contains: reqVO.mobile };
    }
    if (reqVO.sendStatus !== undefined && reqVO.sendStatus !== null) {
      where.send_status = reqVO.sendStatus;
    }
    const sendTime = parseDateTimeRange(reqVO.sendTime);
    if (sendTime) {
      where.send_time = { gte: sendTime[0], lte: sendTime[1] };
    }
    if (reqVO.receiveStatus !== undefined && reqVO.receiveStatus !== null) {
      where.receive_status = reqVO.receiveStatus;
    }
    const receiveTime = parseDateTimeRange(reqVO.receiveTime);
    if (receiveTime) {
      where.receive_time = { gte: receiveTime[0], lte: receiveTime[1] };
    }
    return where;
  }
}
