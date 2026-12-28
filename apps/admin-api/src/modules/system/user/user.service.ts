import { forwardRef, Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Prisma, type system_users } from '@prisma/client';

import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { ErrorCode } from '../../../common/exception/error-code';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import { PrismaService } from '../../../framework/prisma/prisma.service';
import { RedisService } from '../../../framework/redis/redis.service';
import { DeptService } from '../dept/dept.service';
import { PostService } from '../dept/post.service';
import { ROLE_CODE_SUPER_ADMIN, ROLE_CODE_TENANT_ADMIN } from '../enums/system.enums';
import { OAuth2TokenService } from '../oauth2/oauth2-token.service';
import { PermissionService } from '../permission/permission.service';
import { RoleService } from '../role/role.service';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { TenantService } from '../tenant/tenant.service';
import {
  parseDateTimeRange,
  stringifyLongIds,
  toBigIntIds,
} from '../utils/system.util';
import type { UserPageReqDto, UserSaveReqDto } from './user.dto';
import type { UserImportRow } from './user.excel';

/** 用户导入结果，对应芋道 UserImportRespVO */
export interface UserImportRespVo {
  createUsernames: string[];
  updateUsernames: string[];
  failureUsernames: Record<string, string>;
}

/**
 * 后台用户 Service，对应芋道 AdminUserServiceImpl。
 */
@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly deptService: DeptService,
    private readonly postService: PostService,
    private readonly roleService: RoleService,
    @Inject(forwardRef(() => PermissionService))
    private readonly permissionService: PermissionService,
    private readonly oauth2TokenService: OAuth2TokenService,
    @Inject(forwardRef(() => TenantService))
    private readonly tenantService: TenantService,
  ) {}

  /** 根据账号获得用户 */
  async getUserByUsername(username: string): Promise<system_users | null> {
    return this.prisma.client.system_users.findFirst({
      where: { username },
      orderBy: { id: 'asc' },
    });
  }

  /** 根据手机号获得用户 */
  async getUserByMobile(mobile: string): Promise<system_users | null> {
    return this.prisma.client.system_users.findFirst({ where: { mobile } });
  }

  /** 根据编号获得用户 */
  async getUser(id: bigint): Promise<system_users | null> {
    return this.prisma.client.system_users.findFirst({ where: { id } });
  }

  /** 注册用户，对应芋道 AdminUserServiceImpl#registerUser */
  async registerUser(
    username: string,
    nickname: string,
    password: string,
  ): Promise<system_users> {
    const config = await this.prisma.client.infra_config.findFirst({
      where: { config_key: 'system.user.register-enabled' },
    });
    if (config?.value !== 'true') {
      throw exception(SystemErrorCodeConstants.USER_REGISTER_DISABLED);
    }
    await this.tenantService.handleTenantInfo(async (tenant) => {
      const count = await this.prisma.client.system_users.count();
      if (count >= tenant.account_count) {
        throw exception(SystemErrorCodeConstants.USER_COUNT_MAX, tenant.account_count);
      }
    });
    await this.validateUsernameUnique(null, username);
    const encodedPassword = await this.encodePassword(password);
    return this.prisma.client.system_users.create({
      data: {
        username,
        nickname,
        password: encodedPassword,
        email: '',
        mobile: '',
        sex: 0,
        avatar: '',
        status: CommonStatusEnum.ENABLE,
      },
    });
  }

  /** 修改用户个人资料，对应芋道 AdminUserServiceImpl#updateUserProfile */
  async updateUserProfile(
    id: bigint,
    reqVO: {
      nickname?: string;
      email?: string;
      mobile?: string;
      sex?: number;
      avatar?: string;
    },
  ): Promise<void> {
    await this.validateUserExists(id);
    await this.validateEmailUnique(id, reqVO.email);
    await this.validateMobileUnique(id, reqVO.mobile);
    const data: Prisma.system_usersUpdateManyMutationInput = { update_time: new Date() };
    if (reqVO.nickname !== undefined && reqVO.nickname !== null) {
      data.nickname = reqVO.nickname;
    }
    if (reqVO.email !== undefined && reqVO.email !== null) {
      data.email = reqVO.email;
    }
    if (reqVO.mobile !== undefined && reqVO.mobile !== null) {
      data.mobile = reqVO.mobile;
    }
    if (reqVO.sex !== undefined && reqVO.sex !== null) {
      data.sex = reqVO.sex;
    }
    if (reqVO.avatar !== undefined && reqVO.avatar !== null) {
      data.avatar = reqVO.avatar;
    }
    await this.prisma.client.system_users.updateMany({ where: { id }, data });
  }

  /** 用户修改密码（校验旧密码），对应芋道 AdminUserServiceImpl#updateUserPassword(id, reqVO) */
  async updateUserPasswordByOld(
    id: bigint,
    oldPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.validateUserExists(id);
    const matched = await this.isPasswordMatch(oldPassword, user!.password);
    if (!matched) {
      throw exception(SystemErrorCodeConstants.USER_PASSWORD_FAILED);
    }
    await this.updateUserPassword(id, newPassword);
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

  /** 获得用户分页列表 */
  async getUserPage(reqVO: UserPageReqDto): Promise<PageResult<system_users>> {
    let userIds: bigint[] | null = null;
    if (reqVO.roleId !== undefined && reqVO.roleId !== null) {
      userIds = await this.permissionService.getUserRoleIdListByRoleId([BigInt(reqVO.roleId)]);
      if (userIds.length === 0) {
        return PageResult.empty();
      }
    }
    const where = await this.buildUserWhere(reqVO, userIds);
    const [total, list] = await Promise.all([
      this.prisma.client.system_users.count({ where }),
      this.prisma.client.system_users.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: reqVO.offset,
        take: reqVO.pageSize,
      }),
    ]);
    return new PageResult(list, total);
  }

  /** 按分页条件获得全部用户，用于导出 */
  async getUserListByFilters(reqVO: UserPageReqDto): Promise<system_users[]> {
    let userIds: bigint[] | null = null;
    if (reqVO.roleId !== undefined && reqVO.roleId !== null) {
      userIds = await this.permissionService.getUserRoleIdListByRoleId([BigInt(reqVO.roleId)]);
      if (userIds.length === 0) {
        return [];
      }
    }
    const where = await this.buildUserWhere(reqVO, userIds);
    return this.prisma.client.system_users.findMany({
      where,
      orderBy: { id: 'desc' },
    });
  }

  /** 按编号集合获得用户列表 */
  async getUserList(ids: bigint[]): Promise<system_users[]> {
    if (ids.length === 0) {
      return [];
    }
    return this.prisma.client.system_users.findMany({
      where: { id: { in: ids } },
      orderBy: { id: 'asc' },
    });
  }

  /** 按状态与部门获得用户列表 */
  async getUserListByStatus(status: number, deptId?: bigint): Promise<system_users[]> {
    return this.prisma.client.system_users.findMany({
      where: {
        status,
        ...(deptId !== undefined ? { dept_id: deptId } : {}),
      },
      orderBy: { id: 'asc' },
    });
  }

  /** 按昵称模糊查询用户列表 */
  async getUserListByNickname(nickname: string): Promise<system_users[]> {
    return this.prisma.client.system_users.findMany({
      where: { nickname: { contains: nickname } },
      orderBy: { id: 'asc' },
    });
  }

  /** 创建用户 */
  async createUser(reqVO: UserSaveReqDto): Promise<bigint> {
    // 校验租户账号配额
    await this.tenantService.handleTenantInfo(async (tenant) => {
      const count = await this.prisma.client.system_users.count();
      if (count >= tenant.account_count) {
        throw exception(SystemErrorCodeConstants.USER_COUNT_MAX, tenant.account_count);
      }
    });
    // 校验正确性
    await this.validateUserForCreateOrUpdate(
      null,
      reqVO.username,
      reqVO.mobile,
      reqVO.email,
      reqVO.deptId,
      reqVO.postIds,
    );
    if (!reqVO.password) {
      throw exception0(400, '密码不能为空');
    }
    const postIds = toBigIntIds(reqVO.postIds ?? []);
    const encodedPassword = await this.encodePassword(reqVO.password);
    return this.prisma.client.$transaction(async (tx) => {
      const user = await tx.system_users.create({
        data: {
          username: reqVO.username,
          nickname: reqVO.nickname ?? '',
          password: encodedPassword,
          remark: reqVO.remark ?? null,
          dept_id: reqVO.deptId !== undefined && reqVO.deptId !== null ? BigInt(reqVO.deptId) : null,
          post_ids:
            reqVO.postIds === undefined || reqVO.postIds === null
              ? null
              : stringifyLongIds(postIds),
          email: reqVO.email ?? '',
          mobile: reqVO.mobile ?? '',
          sex: reqVO.sex ?? 0,
          avatar: reqVO.avatar ?? '',
          status: CommonStatusEnum.ENABLE,
        },
      });
      if (postIds.length > 0) {
        await tx.system_user_post.createMany({
          data: postIds.map((postId) => ({ user_id: user.id, post_id: postId })),
        });
      }
      return user.id;
    });
  }

  /** 修改用户 */
  async updateUser(reqVO: UserSaveReqDto): Promise<void> {
    const id = reqVO.id !== undefined && reqVO.id !== null ? BigInt(reqVO.id) : null;
    if (id === null) {
      throw exception(SystemErrorCodeConstants.USER_NOT_EXISTS);
    }
    await this.validateUserForCreateOrUpdate(
      id,
      reqVO.username,
      reqVO.mobile,
      reqVO.email,
      reqVO.deptId,
      reqVO.postIds,
    );
    const postIds = toBigIntIds(reqVO.postIds ?? []);
    const data: Prisma.system_usersUpdateManyMutationInput = {
      username: reqVO.username,
      update_time: new Date(),
    };
    // MyBatis-Plus 默认忽略 null 字段更新，这里仅更新请求中显式传入的字段
    if (reqVO.nickname !== undefined && reqVO.nickname !== null) {
      data.nickname = reqVO.nickname;
    }
    if (reqVO.remark !== undefined && reqVO.remark !== null) {
      data.remark = reqVO.remark;
    }
    if (reqVO.deptId !== undefined && reqVO.deptId !== null) {
      data.dept_id = BigInt(reqVO.deptId);
    }
    if (reqVO.postIds !== undefined && reqVO.postIds !== null) {
      data.post_ids = stringifyLongIds(postIds);
    }
    if (reqVO.email !== undefined && reqVO.email !== null) {
      data.email = reqVO.email;
    }
    if (reqVO.mobile !== undefined && reqVO.mobile !== null) {
      data.mobile = reqVO.mobile;
    }
    if (reqVO.sex !== undefined && reqVO.sex !== null) {
      data.sex = reqVO.sex;
    }
    if (reqVO.avatar !== undefined && reqVO.avatar !== null) {
      data.avatar = reqVO.avatar;
    }
    await this.prisma.client.$transaction(async (tx) => {
      await tx.system_users.updateMany({ where: { id }, data });
      await this.updateUserPost(tx, id, postIds);
    });
  }

  /** 重置用户密码 */
  async updateUserPassword(id: bigint, password: string): Promise<void> {
    await this.validateUserExists(id);
    const encodedPassword = await this.encodePassword(password);
    await this.prisma.client.system_users.updateMany({
      where: { id },
      data: { password: encodedPassword, update_time: new Date() },
    });
  }

  /** 修改用户状态 */
  async updateUserStatus(id: bigint, status: number): Promise<void> {
    await this.validateUserExists(id);
    if (status === CommonStatusEnum.DISABLE) {
      await this.validateUserNotAdmin(id, SystemErrorCodeConstants.USER_ADMIN_NOT_ALLOW_DISABLE);
    }
    await this.prisma.client.system_users.updateMany({
      where: { id },
      data: { status, update_time: new Date() },
    });
    if (status === CommonStatusEnum.DISABLE) {
      await this.oauth2TokenService.removeAdminUserTokens([id]);
    }
  }

  /** 删除用户 */
  async deleteUser(id: bigint): Promise<void> {
    await this.validateUserExists(id);
    await this.validateUserNotAdmin(id, SystemErrorCodeConstants.USER_ADMIN_NOT_ALLOW_DELETE);
    await this.prisma.client.$transaction(async (tx) => {
      await tx.system_users.updateMany({ where: { id }, data: { deleted: true } });
      await tx.system_user_role.updateMany({ where: { user_id: id }, data: { deleted: true } });
      await tx.system_user_post.updateMany({ where: { user_id: id }, data: { deleted: true } });
    });
    await this.oauth2TokenService.removeAdminUserTokens([id]);
    await this.redis.deleteByPattern('user_role_ids*');
  }

  /** 批量删除用户 */
  async deleteUserList(ids: bigint[]): Promise<void> {
    const uniqueIds = toBigIntIds(ids);
    for (const id of uniqueIds) {
      await this.validateUserNotAdmin(id, SystemErrorCodeConstants.USER_ADMIN_NOT_ALLOW_DELETE);
    }
    const existing = await this.prisma.client.system_users.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    const existingIds = existing.map((item) => item.id);
    await this.prisma.client.$transaction(async (tx) => {
      if (existingIds.length > 0) {
        await tx.system_users.updateMany({
          where: { id: { in: existingIds } },
          data: { deleted: true },
        });
      }
      await tx.system_user_role.updateMany({
        where: { user_id: { in: uniqueIds } },
        data: { deleted: true },
      });
      await tx.system_user_post.updateMany({
        where: { user_id: { in: uniqueIds } },
        data: { deleted: true },
      });
    });
    await this.oauth2TokenService.removeAdminUserTokens(existingIds);
    await this.redis.deleteByPattern('user_role_ids*');
  }

  /** 导入用户列表，对应芋道 AdminUserServiceImpl.importUserList */
  async importUserList(
    importUsers: UserImportRow[],
    isUpdateSupport: boolean,
  ): Promise<UserImportRespVo> {
    if (importUsers.length === 0) {
      throw exception(SystemErrorCodeConstants.USER_IMPORT_LIST_IS_EMPTY);
    }
    const config = await this.prisma.client.infra_config.findFirst({
      where: { config_key: 'system.user.init-password' },
    });
    const initPassword = config?.value ?? '';
    if (!initPassword) {
      throw exception(SystemErrorCodeConstants.USER_IMPORT_INIT_PASSWORD);
    }
    const createUsernames: string[] = [];
    const updateUsernames: string[] = [];
    const failureUsernames: Record<string, string> = {};
    const disabledUserIds: bigint[] = [];
    let index = 1;
    for (const importUser of importUsers) {
      const currentIndex = index++;
      const validationError = this.validateImportRow(importUser);
      if (validationError) {
        failureUsernames[importUser.username || `第 ${currentIndex} 行`] = validationError;
        continue;
      }
      try {
        await this.validateUserForCreateOrUpdate(
          null,
          null,
          importUser.mobile,
          importUser.email,
          importUser.deptId,
          undefined,
        );
      } catch (error) {
        failureUsernames[importUser.username || `第 ${currentIndex} 行`] =
          error instanceof Error ? error.message : String(error);
        continue;
      }
      const existUser = await this.getUserByUsername(importUser.username);
      if (!existUser) {
        await this.prisma.client.system_users.create({
          data: {
            username: importUser.username,
            nickname: importUser.nickname ?? '',
            password: await this.encodePassword(initPassword),
            dept_id:
              importUser.deptId !== undefined && importUser.deptId !== null
                ? BigInt(importUser.deptId)
                : null,
            email: importUser.email ?? '',
            mobile: importUser.mobile ?? '',
            sex: importUser.sex ?? 0,
            status: importUser.status ?? CommonStatusEnum.ENABLE,
            post_ids: '[]',
            avatar: '',
          },
        });
        createUsernames.push(importUser.username);
        continue;
      }
      if (!isUpdateSupport) {
        failureUsernames[importUser.username] = SystemErrorCodeConstants.USER_USERNAME_EXISTS.msg;
        continue;
      }
      if (importUser.status === CommonStatusEnum.DISABLE) {
        try {
          await this.validateUserNotAdmin(
            existUser.id,
            SystemErrorCodeConstants.USER_ADMIN_NOT_ALLOW_DISABLE,
          );
        } catch (error) {
          failureUsernames[importUser.username] =
            error instanceof Error ? error.message : String(error);
          continue;
        }
      }
      const data: Prisma.system_usersUpdateManyMutationInput = { update_time: new Date() };
      if (importUser.nickname !== undefined) {
        data.nickname = importUser.nickname;
      }
      if (importUser.deptId !== undefined) {
        data.dept_id = importUser.deptId !== null ? BigInt(importUser.deptId) : null;
      }
      if (importUser.email !== undefined) {
        data.email = importUser.email;
      }
      if (importUser.mobile !== undefined) {
        data.mobile = importUser.mobile;
      }
      if (importUser.sex !== undefined) {
        data.sex = importUser.sex;
      }
      if (importUser.status !== undefined) {
        data.status = importUser.status;
      }
      const updated = await this.prisma.client.system_users.updateMany({
        where: { id: existUser.id },
        data,
      });
      if (updated.count > 0 && importUser.status === CommonStatusEnum.DISABLE) {
        disabledUserIds.push(existUser.id);
      }
      updateUsernames.push(importUser.username);
    }
    await this.oauth2TokenService.removeAdminUserTokens(disabledUserIds);
    return { createUsernames, updateUsernames, failureUsernames };
  }

  private async buildUserWhere(
    reqVO: UserPageReqDto,
    userIds: bigint[] | null,
  ): Promise<Prisma.system_usersWhereInput> {
    const deptIds =
      reqVO.deptId !== undefined && reqVO.deptId !== null
        ? await this.getDeptCondition(BigInt(reqVO.deptId))
        : [];
    const createTime = parseDateTimeRange(reqVO.createTime);
    return {
      ...(reqVO.username ? { username: { contains: reqVO.username } } : {}),
      ...(reqVO.mobile ? { mobile: { contains: reqVO.mobile } } : {}),
      ...(reqVO.status !== undefined && reqVO.status !== null ? { status: reqVO.status } : {}),
      ...(createTime ? { create_time: { gte: createTime[0], lte: createTime[1] } } : {}),
      ...(deptIds.length > 0 ? { dept_id: { in: deptIds } } : {}),
      ...(userIds && userIds.length > 0 ? { id: { in: userIds } } : {}),
    };
  }

  /** 获得部门条件：指定部门及其所有子部门编号 */
  private async getDeptCondition(deptId: bigint): Promise<bigint[]> {
    const children = await this.deptService.getChildDeptList([deptId]);
    return [deptId, ...children.map((dept) => dept.id)];
  }

  private async updateUserPost(
    tx: Prisma.TransactionClient,
    userId: bigint,
    postIds: bigint[],
  ): Promise<void> {
    const dbList = await tx.system_user_post.findMany({
      where: { user_id: userId },
      select: { post_id: true },
    });
    const dbPostIds = new Set(dbList.map((item) => item.post_id.toString()));
    const targetIds = new Set(postIds.map((id) => id.toString()));
    const createPostIds = [...targetIds].filter((id) => !dbPostIds.has(id)).map((id) => BigInt(id));
    const deletePostIds = [...dbPostIds].filter((id) => !targetIds.has(id)).map((id) => BigInt(id));
    if (createPostIds.length > 0) {
      await tx.system_user_post.createMany({
        data: createPostIds.map((postId) => ({ user_id: userId, post_id: postId })),
      });
    }
    if (deletePostIds.length > 0) {
      await tx.system_user_post.updateMany({
        where: { user_id: userId, post_id: { in: deletePostIds } },
        data: { deleted: true },
      });
    }
  }

  private async validateUserForCreateOrUpdate(
    id: bigint | null,
    username: string | null | undefined,
    mobile: string | null | undefined,
    email: string | null | undefined,
    deptId: number | null | undefined,
    postIds: number[] | null | undefined,
  ): Promise<system_users | null> {
    const user = await this.validateUserExists(id);
    await this.validateUsernameUnique(id, username);
    await this.validateMobileUnique(id, mobile);
    await this.validateEmailUnique(id, email);
    await this.deptService.validateDeptList([
      deptId !== undefined && deptId !== null ? BigInt(deptId) : null,
    ]);
    await this.postService.validatePostList(toBigIntIds(postIds ?? []));
    return user;
  }

  private async validateUserExists(id: bigint | null): Promise<system_users | null> {
    if (id === null) {
      return null;
    }
    const user = await this.getUser(id);
    if (!user) {
      throw exception(SystemErrorCodeConstants.USER_NOT_EXISTS);
    }
    return user;
  }

  private async validateUsernameUnique(
    id: bigint | null,
    username: string | null | undefined,
  ): Promise<void> {
    if (!username || !username.trim()) {
      return;
    }
    const user = await this.getUserByUsername(username);
    if (user && (id === null || user.id !== id)) {
      throw exception(SystemErrorCodeConstants.USER_USERNAME_EXISTS);
    }
  }

  private async validateMobileUnique(
    id: bigint | null,
    mobile: string | null | undefined,
  ): Promise<void> {
    if (!mobile || !mobile.trim()) {
      return;
    }
    const user = await this.prisma.client.system_users.findFirst({ where: { mobile } });
    if (user && (id === null || user.id !== id)) {
      throw exception(SystemErrorCodeConstants.USER_MOBILE_EXISTS);
    }
  }

  private async validateEmailUnique(
    id: bigint | null,
    email: string | null | undefined,
  ): Promise<void> {
    if (!email || !email.trim()) {
      return;
    }
    const user = await this.prisma.client.system_users.findFirst({ where: { email } });
    if (user && (id === null || user.id !== id)) {
      throw exception(SystemErrorCodeConstants.USER_EMAIL_EXISTS);
    }
  }

  private async validateUserNotAdmin(id: bigint, errorCode: ErrorCode): Promise<void> {
    const roleIds = await this.permissionService.getUserRoleIdListByUserId(id);
    if (roleIds.length === 0) {
      return;
    }
    const roles = await this.roleService.getRoleList(roleIds);
    for (const role of roles) {
      if (role.code === ROLE_CODE_SUPER_ADMIN || role.code === ROLE_CODE_TENANT_ADMIN) {
        throw exception(errorCode);
      }
    }
  }

  private validateImportRow(importUser: UserImportRow): string | null {
    if (!importUser.username || !importUser.username.trim()) {
      return '用户账号不能为空';
    }
    if (!/^[a-zA-Z0-9]{4,30}$/.test(importUser.username)) {
      return '用户账号由 数字、字母 组成';
    }
    if (importUser.nickname && importUser.nickname.length > 30) {
      return '用户昵称长度不能超过30个字符';
    }
    if (importUser.email) {
      if (importUser.email.length > 50) {
        return '邮箱长度不能超过 50 个字符';
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(importUser.email)) {
        return '邮箱格式不正确';
      }
    }
    if (importUser.mobile && !/^1[3-9]\d{9}$/.test(importUser.mobile)) {
      return '手机号格式不正确';
    }
    return null;
  }

  private async encodePassword(password: string): Promise<string> {
    return bcrypt.hash(password, 10);
  }
}
