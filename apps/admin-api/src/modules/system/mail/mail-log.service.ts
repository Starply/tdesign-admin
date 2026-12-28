import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type system_mail_account,
  type system_mail_log,
  type system_mail_template,
} from '@prisma/client';

import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { MailSendStatusEnum } from '../enums/system.enums';
import { parseDateTimeRange } from '../utils/system.util';
import type { MailLogPageReqDto } from './mail-log.dto';

/**
 * 邮件日志 Service，对应芋道 MailLogServiceImpl。
 */
@Injectable()
export class MailLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** 创建邮件发送日志 */
  async createMailLog(
    userId: bigint | null,
    userType: number | null,
    toMails: string[],
    ccMails: string[],
    bccMails: string[],
    account: system_mail_account,
    template: system_mail_template,
    templateContent: string,
    templateParams: Record<string, unknown>,
    isSend: boolean,
  ): Promise<bigint> {
    const created = await this.prisma.client.system_mail_log.create({
      data: {
        user_id: userId,
        user_type: userType,
        to_mails: toMails.join(','),
        cc_mails: ccMails.join(','),
        bcc_mails: bccMails.join(','),
        account_id: account.id,
        from_mail: account.mail,
        template_id: template.id,
        template_code: template.code,
        template_nickname: template.nickname,
        template_title: template.title,
        template_content: templateContent,
        template_params: JSON.stringify(templateParams ?? {}),
        send_status: isSend ? MailSendStatusEnum.INIT : MailSendStatusEnum.IGNORE,
      },
    });
    return created.id;
  }

  /** 获得邮件日志分页 */
  async getMailLogPage(reqVO: MailLogPageReqDto): Promise<PageResult<system_mail_log>> {
    const where = this.buildMailLogWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_mail_log.count({ where }),
      this.prisma.client.system_mail_log.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得邮件日志 */
  async getMailLog(id: bigint): Promise<system_mail_log | null> {
    return this.prisma.client.system_mail_log.findFirst({ where: { id } });
  }

  private buildMailLogWhere(reqVO: MailLogPageReqDto): Prisma.system_mail_logWhereInput {
    const where: Prisma.system_mail_logWhereInput = {};
    if (reqVO.userId !== undefined && reqVO.userId !== null) {
      where.user_id = BigInt(reqVO.userId);
    }
    if (reqVO.userType !== undefined && reqVO.userType !== null) {
      where.user_type = reqVO.userType;
    }
    if (reqVO.accountId !== undefined && reqVO.accountId !== null) {
      where.account_id = BigInt(reqVO.accountId);
    }
    if (reqVO.templateId !== undefined && reqVO.templateId !== null) {
      where.template_id = BigInt(reqVO.templateId);
    }
    if (reqVO.sendStatus !== undefined && reqVO.sendStatus !== null) {
      where.send_status = reqVO.sendStatus;
    }
    if (reqVO.toMail) {
      where.to_mails = { contains: reqVO.toMail };
    }
    const sendTime = parseDateTimeRange(reqVO.sendTime);
    if (sendTime) {
      where.send_time = { gte: sendTime[0], lte: sendTime[1] };
    }
    return where;
  }
}
