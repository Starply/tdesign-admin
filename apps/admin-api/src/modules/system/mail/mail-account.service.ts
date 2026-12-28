import { Injectable } from '@nestjs/common';
import { Prisma, type system_mail_account } from '@prisma/client';

import { exception } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import type { MailAccountPageReqDto, MailAccountSaveReqDto } from './mail-account.dto';

/**
 * 邮箱账号 Service，对应芋道 MailAccountServiceImpl。
 */
@Injectable()
export class MailAccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** 创建邮箱账号 */
  async createMailAccount(reqVO: MailAccountSaveReqDto): Promise<bigint> {
    const created = await this.prisma.client.system_mail_account.create({
      data: {
        mail: reqVO.mail,
        username: reqVO.username,
        password: reqVO.password,
        host: reqVO.host,
        port: reqVO.port,
        ssl_enable: reqVO.sslEnable,
        starttls_enable: reqVO.starttlsEnable,
        timeout: reqVO.timeout,
      },
    });
    return created.id;
  }

  /** 更新邮箱账号 */
  async updateMailAccount(reqVO: MailAccountSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    await this.validateMailAccountExists(id);
    await this.prisma.client.system_mail_account.updateMany({
      where: { id: id! },
      data: {
        mail: reqVO.mail,
        username: reqVO.username,
        password: reqVO.password,
        host: reqVO.host,
        port: reqVO.port,
        ssl_enable: reqVO.sslEnable,
        starttls_enable: reqVO.starttlsEnable,
        timeout: reqVO.timeout,
        update_time: new Date(),
      },
    });
    await this.evictMailAccountCache();
  }

  /** 删除邮箱账号 */
  async deleteMailAccount(id: bigint): Promise<void> {
    await this.validateMailAccountExists(id);
    if ((await this.countTemplateByAccountId(id)) > 0) {
      throw exception(SystemErrorCodeConstants.MAIL_ACCOUNT_RELATE_TEMPLATE_EXISTS);
    }
    await this.prisma.client.system_mail_account.updateMany({
      where: { id },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictMailAccountCache();
  }

  /** 批量删除邮箱账号 */
  async deleteMailAccountList(ids: bigint[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    for (const id of ids) {
      if ((await this.countTemplateByAccountId(id)) > 0) {
        throw exception(SystemErrorCodeConstants.MAIL_ACCOUNT_RELATE_TEMPLATE_EXISTS);
      }
    }
    await this.prisma.client.system_mail_account.updateMany({
      where: { id: { in: ids } },
      data: { deleted: true, update_time: new Date() },
    });
    await this.evictMailAccountCache();
  }

  /** 获得邮箱账号 */
  async getMailAccount(id: bigint): Promise<system_mail_account | null> {
    return this.prisma.client.system_mail_account.findFirst({ where: { id } });
  }

  /** 获得邮箱账号分页 */
  async getMailAccountPage(
    reqVO: MailAccountPageReqDto,
  ): Promise<PageResult<system_mail_account>> {
    const where: Prisma.system_mail_accountWhereInput = {};
    if (reqVO.mail) {
      where.mail = { contains: reqVO.mail };
    }
    if (reqVO.username) {
      where.username = { contains: reqVO.username };
    }
    const [total, list] = await Promise.all([
      this.prisma.client.system_mail_account.count({ where }),
      this.prisma.client.system_mail_account.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 获得全部邮箱账号列表 */
  async getMailAccountList(): Promise<system_mail_account[]> {
    return this.prisma.client.system_mail_account.findMany({ orderBy: { id: 'asc' } });
  }

  private async validateMailAccountExists(id: bigint | null): Promise<void> {
    if (id === null) {
      throw exception(SystemErrorCodeConstants.MAIL_ACCOUNT_NOT_EXISTS);
    }
    const account = await this.getMailAccount(id);
    if (!account) {
      throw exception(SystemErrorCodeConstants.MAIL_ACCOUNT_NOT_EXISTS);
    }
  }

  private async countTemplateByAccountId(accountId: bigint): Promise<number> {
    return this.prisma.client.system_mail_template.count({
      where: { account_id: accountId },
    });
  }

  private async evictMailAccountCache(): Promise<void> {
    await this.redis.deleteByPattern('mail_account*');
  }
}
