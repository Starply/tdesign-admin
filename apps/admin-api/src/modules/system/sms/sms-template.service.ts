import { Injectable } from '@nestjs/common';
import { Prisma, type system_sms_template } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange } from '../utils/system.util';
import { SmsChannelService } from './sms-channel.service';
import { SmsLogService } from './sms-log.service';
import type {
  SmsTemplatePageReqDto,
  SmsTemplateSaveReqDto,
  SmsTemplateSendReqDto,
} from './sms-template.dto';

const PATTERN_PARAMS = /\{(.*?)\}/g;

/**
 * 短信模板 Service，对应芋道 SmsTemplateServiceImpl / SmsSendServiceImpl。
 * 说明：未接入第三方短信平台 SDK，新增/修改时跳过 Java 的 validateApiTemplate 远程校验；
 * 发送短信时仅校验并写入发送日志（sendStatus=INIT/IGNORE），不做实际投递。
 */
@Injectable()
export class SmsTemplateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly smsChannelService: SmsChannelService,
    private readonly smsLogService: SmsLogService,
  ) {}

  /** 创建短信模板 */
  async createSmsTemplate(reqVO: SmsTemplateSaveReqDto): Promise<bigint> {
    const channel = await this.validateSmsChannel(reqVO.channelId);
    await this.validateSmsTemplateCodeDuplicate(null, reqVO.code);
    const created = await this.prisma.client.system_sms_template.create({
      data: {
        type: reqVO.type,
        status: reqVO.status,
        code: reqVO.code,
        name: reqVO.name,
        content: reqVO.content,
        params: JSON.stringify(this.parseTemplateContentParams(reqVO.content)),
        remark: reqVO.remark ?? null,
        api_template_id: reqVO.apiTemplateId ?? '',
        channel_id: channel.id,
        channel_code: channel.code,
      },
    });
    return created.id;
  }

  /** 更新短信模板 */
  async updateSmsTemplate(reqVO: SmsTemplateSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateSmsTemplateExists(id);
    const channel = await this.validateSmsChannel(reqVO.channelId);
    await this.validateSmsTemplateCodeDuplicate(id, reqVO.code);

    const data: Prisma.system_sms_templateUpdateManyMutationInput = {
      type: reqVO.type,
      status: reqVO.status,
      code: reqVO.code,
      name: reqVO.name,
      content: reqVO.content,
      params: JSON.stringify(this.parseTemplateContentParams(reqVO.content)),
      api_template_id: reqVO.apiTemplateId ?? '',
      channel_id: channel.id,
      channel_code: channel.code,
      update_time: new Date(),
    };
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_sms_template.updateMany({ where: { id: id! }, data });
    await this.evictSmsTemplateCache();
  }

  /** 删除短信模板 */
  async deleteSmsTemplate(id: bigint): Promise<void> {
    await this.validateSmsTemplateExists(id);
    await this.prisma.client.system_sms_template.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictSmsTemplateCache();
  }

  /** 批量删除短信模板 */
  async deleteSmsTemplateList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_sms_template.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictSmsTemplateCache();
  }

  /** 获得短信模板 */
  async getSmsTemplate(id: bigint): Promise<system_sms_template | null> {
    return this.prisma.client.system_sms_template.findFirst({ where: { id } });
  }

  /** 按编码获得短信模板 */
  async getSmsTemplateByCode(code: string): Promise<system_sms_template | null> {
    return this.prisma.client.system_sms_template.findFirst({ where: { code } });
  }

  /** 获得短信模板分页 */
  async getSmsTemplatePage(
    reqVO: SmsTemplatePageReqDto,
  ): Promise<PageResult<system_sms_template>> {
    const where = this.buildSmsTemplateWhere(reqVO);
    const [total, list] = await Promise.all([
      this.prisma.client.system_sms_template.count({ where }),
      this.prisma.client.system_sms_template.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按查询条件获得全部短信模板，用于导出 */
  async getSmsTemplateListByFilters(
    reqVO: SmsTemplatePageReqDto,
  ): Promise<system_sms_template[]> {
    return this.prisma.client.system_sms_template.findMany({
      where: this.buildSmsTemplateWhere(reqVO),
      orderBy: { id: 'desc' },
    });
  }

  /** 按状态获得短信模板列表 */
  async getSmsTemplateListByStatus(status: number): Promise<system_sms_template[]> {
    return this.prisma.client.system_sms_template.findMany({
      where: { status },
      orderBy: { id: 'asc' },
    });
  }

  /** 获得指定短信渠道的模板数量 */
  async getSmsTemplateCountByChannelId(channelId: bigint): Promise<number> {
    return this.prisma.client.system_sms_template.count({
      where: { channel_id: channelId },
    });
  }

  /**
   * 发送短信，对应芋道 SmsSendServiceImpl#sendSingleSmsToAdmin。
   * 当前未接入短信平台 SDK，仅写入发送日志（sendStatus=INIT/IGNORE），不做实际投递。
   */
  async sendSms(reqVO: SmsTemplateSendReqDto): Promise<bigint> {
    if (!reqVO.mobile) {
      throw exception(SystemErrorCodeConstants.SMS_SEND_MOBILE_NOT_EXISTS);
    }
    return this.sendSingleSms(
      reqVO.mobile,
      null,
      2,
      reqVO.templateCode,
      reqVO.templateParams ?? {},
    );
  }

  /** 发送单条短信，对应芋道 SmsSendServiceImpl#sendSingleSms */
  async sendSingleSms(
    mobile: string,
    userId: bigint | null,
    userType: number | null,
    templateCode: string,
    templateParams: Record<string, unknown>,
  ): Promise<bigint> {
    const template = await this.getSmsTemplateByCode(templateCode);
    if (!template) {
      throw exception(SystemErrorCodeConstants.SMS_SEND_TEMPLATE_NOT_EXISTS);
    }
    const channel = await this.smsChannelService.getSmsChannel(template.channel_id);
    if (!channel) {
      throw exception(SystemErrorCodeConstants.SMS_CHANNEL_NOT_EXISTS);
    }
    if (!mobile) {
      throw exception(SystemErrorCodeConstants.SMS_SEND_MOBILE_NOT_EXISTS);
    }
    for (const key of this.parseJsonStringArray(template.params)) {
      const value = templateParams[key];
      if (value === undefined || value === null) {
        throw exception(SystemErrorCodeConstants.SMS_SEND_MOBILE_TEMPLATE_PARAM_MISS, key);
      }
    }
    const isSend =
      template.status === CommonStatusEnum.ENABLE &&
      channel.status === CommonStatusEnum.ENABLE;
    const content = this.formatSmsTemplateContent(template.content, templateParams);
    return this.smsLogService.createSmsLog(
      mobile,
      userId,
      userType,
      isSend,
      template,
      content,
      templateParams,
    );
  }

  /** 格式化短信模板内容 */
  formatSmsTemplateContent(content: string, params: Record<string, unknown>): string {
    return content.replace(PATTERN_PARAMS, (match, key: string) =>
      key in params ? String(params[key]) : match,
    );
  }

  /** 解析模板内容中的 {} 变量 */
  parseTemplateContentParams(content: string): string[] {
    const params: string[] = [];
    for (const match of content.matchAll(PATTERN_PARAMS)) {
      if (match[1] !== undefined) {
        params.push(match[1]);
      }
    }
    return params;
  }

  private parseJsonStringArray(value: string | null | undefined): string[] {
    if (!value) {
      return [];
    }
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  }

  private buildSmsTemplateWhere(
    reqVO: SmsTemplatePageReqDto,
  ): Prisma.system_sms_templateWhereInput {
    const where: Prisma.system_sms_templateWhereInput = {};
    if (reqVO.type !== undefined && reqVO.type !== null) {
      where.type = reqVO.type;
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    if (reqVO.code) {
      where.code = { contains: reqVO.code };
    }
    if (reqVO.content) {
      where.content = { contains: reqVO.content };
    }
    if (reqVO.apiTemplateId) {
      where.api_template_id = { contains: reqVO.apiTemplateId };
    }
    if (reqVO.channelId !== undefined && reqVO.channelId !== null) {
      where.channel_id = BigInt(reqVO.channelId);
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    return where;
  }

  private async validateSmsChannel(channelId: number) {
    const channel = await this.smsChannelService.getSmsChannel(BigInt(channelId));
    if (!channel) {
      throw exception(SystemErrorCodeConstants.SMS_CHANNEL_NOT_EXISTS);
    }
    if (channel.status === CommonStatusEnum.DISABLE) {
      throw exception(SystemErrorCodeConstants.SMS_CHANNEL_DISABLE);
    }
    return channel;
  }

  private async validateSmsTemplateExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.SMS_TEMPLATE_NOT_EXISTS);
    }
    const template = await this.getSmsTemplate(id);
    if (!template) {
      throw exception(SystemErrorCodeConstants.SMS_TEMPLATE_NOT_EXISTS);
    }
  }

  private async validateSmsTemplateCodeDuplicate(
    id: bigint | null,
    code: string,
  ): Promise<void> {
    const template = await this.getSmsTemplateByCode(code);
    if (template && (id === null || template.id !== id)) {
      throw exception(SystemErrorCodeConstants.SMS_TEMPLATE_CODE_DUPLICATE, code);
    }
  }

  private async evictSmsTemplateCache(): Promise<void> {
    await this.redis.deleteByPattern('sms_template*');
  }
}
