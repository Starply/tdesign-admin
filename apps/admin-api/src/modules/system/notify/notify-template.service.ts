import { Injectable } from '@nestjs/common';
import { Prisma, type system_notify_template } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { parseJsonStringArray } from '../mappers/system.mappers';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { parseDateTimeRange } from '../utils/system.util';
import { NotifyMessageService } from './notify-message.service';
import type {
  NotifyTemplatePageReqDto,
  NotifyTemplateSaveReqDto,
  NotifyTemplateSendReqDto,
} from './notify-template.dto';

const PATTERN_PARAMS = /\{(.*?)\}/g;

/**
 * 站内信模版 Service，对应芋道 NotifyTemplateServiceImpl / NotifySendServiceImpl。
 */
@Injectable()
export class NotifyTemplateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifyMessageService: NotifyMessageService,
  ) {}

  /** 创建站内信模版 */
  async createNotifyTemplate(reqVO: NotifyTemplateSaveReqDto): Promise<bigint> {
    await this.validateNotifyTemplateCodeDuplicate(null, reqVO.code);
    const created = await this.prisma.client.system_notify_template.create({
      data: {
        name: reqVO.name,
        code: reqVO.code,
        type: reqVO.type,
        nickname: reqVO.nickname,
        content: reqVO.content,
        params: JSON.stringify(this.parseTemplateContentParams(reqVO.content)),
        status: reqVO.status,
        remark: reqVO.remark ?? null,
      },
    });
    return created.id;
  }

  /** 更新站内信模版 */
  async updateNotifyTemplate(reqVO: NotifyTemplateSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateNotifyTemplateExists(id);
    await this.validateNotifyTemplateCodeDuplicate(id, reqVO.code);

    const data: Prisma.system_notify_templateUpdateManyMutationInput = {
      name: reqVO.name,
      code: reqVO.code,
      type: reqVO.type,
      nickname: reqVO.nickname,
      content: reqVO.content,
      params: JSON.stringify(this.parseTemplateContentParams(reqVO.content)),
      status: reqVO.status,
      update_time: new Date(),
    };
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    await this.prisma.client.system_notify_template.updateMany({ where: { id: id! }, data });
    await this.evictNotifyTemplateCache();
  }

  /** 删除站内信模版 */
  async deleteNotifyTemplate(id: bigint): Promise<void> {
    await this.validateNotifyTemplateExists(id);
    await this.prisma.client.system_notify_template.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictNotifyTemplateCache();
  }

  /** 批量删除站内信模版 */
  async deleteNotifyTemplateList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.prisma.client.system_notify_template.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictNotifyTemplateCache();
  }

  /** 获得站内信模版 */
  async getNotifyTemplate(id: bigint): Promise<system_notify_template | null> {
    return this.prisma.client.system_notify_template.findFirst({ where: { id } });
  }

  /** 按模版编码获得站内信模版 */
  async getNotifyTemplateByCode(code: string): Promise<system_notify_template | null> {
    return this.prisma.client.system_notify_template.findFirst({ where: { code } });
  }

  /** 获得站内信模版分页 */
  async getNotifyTemplatePage(
    reqVO: NotifyTemplatePageReqDto,
  ): Promise<PageResult<system_notify_template>> {
    const where: Prisma.system_notify_templateWhereInput = {};
    if (reqVO.code) {
      where.code = { contains: reqVO.code };
    }
    if (reqVO.name) {
      where.name = { contains: reqVO.name };
    }
    if (reqVO.status !== undefined && reqVO.status !== null) {
      where.status = reqVO.status;
    }
    const createTime = parseDateTimeRange(reqVO.createTime);
    if (createTime) {
      where.create_time = { gte: createTime[0], lte: createTime[1] };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_notify_template.count({ where }),
      this.prisma.client.system_notify_template.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按状态获得站内信模版列表 */
  async getNotifyTemplateListByStatus(status: number): Promise<system_notify_template[]> {
    return this.prisma.client.system_notify_template.findMany({
      where: { status },
      orderBy: { id: 'asc' },
    });
  }

  /** 发送站内信，对应芋道 NotifySendServiceImpl#sendSingleNotify */
  async sendNotify(reqVO: NotifyTemplateSendReqDto): Promise<bigint | null> {
    const template = await this.getNotifyTemplateByCode(reqVO.templateCode);
    if (!template) {
      throw exception(SystemErrorCodeConstants.NOTIFY_TEMPLATE_NOT_EXISTS);
    }
    if (template.status === CommonStatusEnum.DISABLE) {
      return null;
    }
    const templateParams = reqVO.templateParams ?? {};
    for (const key of parseJsonStringArray(template.params)) {
      const value = templateParams[key];
      if (value === undefined || value === null) {
        throw exception(SystemErrorCodeConstants.NOTIFY_SEND_TEMPLATE_PARAM_MISS, key);
      }
    }
    const content = template.content.replace(PATTERN_PARAMS, (match, key: string) =>
      key in templateParams ? String(templateParams[key]) : match,
    );
    const userType =
      reqVO.userType === UserTypeEnum.MEMBER ? UserTypeEnum.MEMBER : UserTypeEnum.ADMIN;
    return this.notifyMessageService.createNotifyMessage(
      BigInt(reqVO.userId),
      userType,
      template,
      content,
      templateParams,
    );
  }

  /** 解析模版内容中的 {} 变量，对应芋道 NotifyTemplateServiceImpl#parseTemplateContentParams */
  parseTemplateContentParams(content: string): string[] {
    const params: string[] = [];
    for (const match of content.matchAll(PATTERN_PARAMS)) {
      if (match[1] !== undefined) {
        params.push(match[1]);
      }
    }
    return params;
  }

  private async validateNotifyTemplateExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.NOTIFY_TEMPLATE_NOT_EXISTS);
    }
    const template = await this.getNotifyTemplate(id);
    if (!template) {
      throw exception(SystemErrorCodeConstants.NOTIFY_TEMPLATE_NOT_EXISTS);
    }
  }

  private async validateNotifyTemplateCodeDuplicate(id: bigint | null, code: string): Promise<void> {
    const template = await this.prisma.client.system_notify_template.findFirst({
      where: { code },
    });
    if (template && (id === null || template.id !== id)) {
      throw exception(SystemErrorCodeConstants.NOTIFY_TEMPLATE_CODE_DUPLICATE, code);
    }
  }

  /** 清理 Java 端 @CacheEvict(cacheNames = NOTIFY_TEMPLATE, allEntries = true) 对应缓存 */
  private async evictNotifyTemplateCache(): Promise<void> {
    await this.redis.deleteByPattern('notify_template*');
  }
}
