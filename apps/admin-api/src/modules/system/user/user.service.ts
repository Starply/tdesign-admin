import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

import { PrismaService } from '../../../framework/prisma/prisma.service';

/**
 * 后台用户 Service，对应芋道 AdminUserServiceImpl。
 * 当前批次提供登录、令牌与权限信息所需能力，用户 CRUD 随后续批次补齐。
 */
@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  /** 根据账号获得用户 */
  async getUserByUsername(username: string) {
    return this.prisma.client.system_users.findFirst({
      where: { username },
      orderBy: { id: 'asc' },
    });
  }

  /** 根据编号获得用户 */
  async getUser(id: bigint) {
    return this.prisma.client.system_users.findFirst({ where: { id } });
  }

  /** 校验明文密码与加密密码是否匹配 */
  async isPasswordMatch(rawPassword: string, encodedPassword: string): Promise<boolean> {
    if (!encodedPassword || !encodedPassword.startsWith('$2')) {
      return false;
    }
    try {
      return await bcrypt.compare(rawPassword, encodedPassword);
    } catch {
      return false;
    }
  }

  /** 更新用户最后登录信息 */
  async updateUserLogin(id: bigint, loginIp: string): Promise<void> {
    await this.prisma.client.system_users.update({
      where: { id },
      data: { login_ip: loginIp.slice(0, 50), login_date: new Date() },
    });
  }
}
