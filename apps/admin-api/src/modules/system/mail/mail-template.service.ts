import { Injectable } from '@nestjs/common';
import { Prisma, type system_mail_template } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { parseJsonStringArray } from '../mappers/system.mappers';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange } from '../utils/system.util';
import { MailAccountService } from './mail-account.service';
import { MailLogService } from './mail-log.service';
import type {
  MailTemplatePageReqDto,
  MailTemplateSaveReqDto,
  MailTemplateSendReqDto,
} from './mail-template.dto';

const PATTERN_PARAMS = /\{(.*?)\}/g;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 邮件模版 Service，对应芋道 MailTemplateServiceImpl / MailSendServiceImpl。
 */
@Injectable()
export class MailTemplateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly mailAccountService: MailAccountService,
    private readonly mailLogService: MailLogService,
  ) {}

  /** 创建邮件模版 */
  async createMailTemplate(reqVO: MailTemplateSaveReqDto): Promise<bigint> {
    await this.validateCodeUnique(null, reqVO.code);
    const created = await this.prisma.client.system_mail_template.create({
      data: {
        name: reqVO.name,
        code: reqVO.code,
        account_id: BigInt(reqVO.accountId),
        nickname: reqVO.nickname ?? null,
        title: reqVO.title,
        content: reqVO.content,
        params: JSON.stringify(this.parseTemplateTitleAndContentParams(reqVO.title, reqVO.content)),
        status: reqVO.status,
        remark: reqVO.remark ?? null,
      },
    });
    return created.id;
  }

  /** 更新邮件模版 */
  async updateMailTemplate(reqVO: MailTemplateSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateMailTemplateExists(id);
    await this.validateCodeUnique(id, reqVO.code);

    const data: Prisma.system_mail_templateUpdateManyMutationInput = {
      name: reqVO.name,
      code: reqVO.code,
      account_id: BigInt(reqVO.accountId),
      title: reqVO.title,
      content: reqVO.content,
      params: JSON.stringify(this.parseTemplateTitleAndContentParams(reqVO.title, reqVO.content)),
      status: reqVO.status,
      update_time: new Date(),
    };
    if (reqVO.nickname !== undefined && reqVO.nickname !== null) {
      data.nickname = reqVO.nickname;
    }
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_mail_template.updateMany({ where: { id: id! }, data });
    await this.evictMailTemplateCache();
  }

  /** 删除邮件模版 */
  async deleteMailTemplate(id: bigint): Promise<void> {
    await this.validateMailTemplateExists(id);
    await this.prisma.client.system_mail_template.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictMailTemplateCache();
  }

  /** 批量删除邮件模版 */
  async deleteMailTemplateList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_mail_template.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictMailTemplateCache();
  }

  /** 获得邮件模版 */
  async getMailTemplate(id: bigint): Promise<system_mail_template | null> {
    return this.prisma.client.system_mail_template.findFirst({ where: { id } });
  }

  /** 按编码获得邮件模版 */
  async getMailTemplateByCode(code: string): Promise<system_mail_template | null> {
    return this.prisma.client.system_mail_template.findFirst({ where: { code } });
  }

  /** 获得邮件模版分页 */
  async getMailTemplatePage(
    reqVO: MailTemplatePageReqDto,
  ): Promise<PageResult<system_mail_template>> {
    const where = this.buildMailTemplateWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_mail_template.count({ where }),
      this.prisma.client.system_mail_template.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部邮件模版，用于导出 */
  async getMailTemplateListByFilters(
    reqVO: MailTemplatePageReqDto,
  ): Promise<system_mail_template[]> {
    return this.prisma.client.system_mail_template.findMany({
      where: this.buildMailTemplateWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 按状态获得邮件模版列表 */
  async getMailTemplateListByStatus(status: number): Promise<system_mail_template[]> {
    return this.prisma.client.system_mail_template.findMany({
      where: { status },
      orderBy: { id: 'asc' },
    });
  }

  /** 获得指定邮箱账号的模版数量 */
  async getMailTemplateCountByAccountId(accountId: bigint): Promise<number> {
    return this.prisma.client.system_mail_template.count({
      where: { account_id: accountId },
    });
  }

  /**
   * 发送单封邮件，对应芋道 MailSendServiceImpl#sendSingleMail。
   * 当前未接入 MQ / SMTP，仅校验并写入发送日志（sendStatus=INIT/IGNORE），不做实际投递。
   */
  async sendMail(userId: bigint, reqVO: MailTemplateSendReqDto): Promise<bigint> {
    const template = await this.getMailTemplateByCode(reqVO.templateCode);
    if (!template) {
      throw exception(SystemErrorCodeConstants.MAIL_TEMPLATE_NOT_EXISTS);
    }
    const account = await this.mailAccountService.getMailAccount(template.account_id);
    if (!account) {
      throw exception(SystemErrorCodeConstants.MAIL_ACCOUNT_NOT_EXISTS);
    }
    const templateParams = reqVO.templateParams ?? {};
    for (const key of parseJsonStringArray(template.params)) {
      const value = templateParams[key];
      if (value === undefined || value === null) {
        throw exception(SystemErrorCodeConstants.MAIL_SEND_TEMPLATE_PARAM_MISS, key);
      }
    }

    const toMailSet = new Set<string>();
    const ccMailSet = new Set<string>();
    const bccMailSet = new Set<string>();
    const user = await this.prisma.client.system_users.findFirst({ where: { id: userId } });
    if (user?.email && EMAIL_PATTERN.test(user.email)) {
      toMailSet.add(user.email);
    }
    for (const mail of reqVO.toMails ?? []) {
      if (EMAIL_PATTERN.test(mail)) {
        toMailSet.add(mail);
      }
    }
    for (const mail of reqVO.ccMails ?? []) {
      if (EMAIL_PATTERN.test(mail)) {
        ccMailSet.add(mail);
      }
    }
    for (const mail of reqVO.bccMails ?? []) {
      if (EMAIL_PATTERN.test(mail)) {
        bccMailSet.add(mail);
      }
    }
    if (toMailSet.size === 0) {
      throw exception(SystemErrorCodeConstants.MAIL_SEND_MAIL_NOT_EXISTS);
    }

    const isSend = template.status === CommonStatusEnum.ENABLE;
    const title = this.formatMailTitle(template.title, templateParams);
    const content = this.formatTemplateText(template.content, templateParams);
    return this.mailLogService.createMailLog(
      userId,
      UserTypeEnum.ADMIN,
      [...toMailSet],
      [...ccMailSet],
      [...bccMailSet],
      account,
      template,
      content,
      templateParams,
      isSend,
    );
  }

  /** 解析标题和内容中的参数并去重，对应芋道 parseTemplateTitleAndContentParams */
  parseTemplateTitleAndContentParams(title: string, content: string): string[] {
    const allParams: string[] = [];
    for (const text of [title, content]) {
      for (const match of text.matchAll(PATTERN_PARAMS)) {
        if (match[1] !== undefined && !allParams.includes(match[1])) {
          allParams.push(match[1]);
        }
      }
    }
    return allParams;
  }

  private formatTemplateText(text: string, params: Record<string, unknown>): string {
    return text.replace(PATTERN_PARAMS, (match, key: string) =>
      key in params ? String(params[key]) : match,
    );
  }

  /** 格式化邮件标题并反转义 HTML 实体，对应芋道 formatMailTitle */
  private formatMailTitle(title: string, params: Record<string, unknown>): string {
    const formatted = this.formatTemplateText(title, params);
    if (!formatted) {
      return formatted;
    }
    return formatted
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'")
      .replaceAll('&nbsp;', ' ');
  }

  private buildMailTemplateWhere(
    reqVO: MailTemplatePageReqDto,
  ): Prisma.system_mail_templateWhereInput {
    const where: Prisma.system_mail_templateWhereInput = {};
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    if (reqVO.code) {
      where.code = { contains: reqVO.code };
    }
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.accountId !== undefined && reqVO.accountId !== null) {
      where.account_id = BigInt(reqVO.accountId);
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    return where;
  }

  private async validateMailTemplateExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.MAIL_TEMPLATE_NOT_EXISTS);
    }
    const template = await this.getMailTemplate(id);
    if (!template) {
      throw exception(SystemErrorCodeConstants.MAIL_TEMPLATE_NOT_EXISTS);
    }
  }

  private async validateCodeUnique(id: bigint | null, code: string): Promise<void> {
    const template = await this.getMailTemplateByCode(code);
    if (template && (id === null || template.id !== id)) {
      throw exception(SystemErrorCodeConstants.MAIL_TEMPLATE_CODE_EXISTS, code);
    }
  }

  private async evictMailTemplateCache(): Promise<void> {
    await this.redis.deleteByPattern('mail_template*');
  }
}
