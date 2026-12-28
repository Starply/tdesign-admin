import { Body, Controller, Get, HttpCode, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { RequestContext } from '../../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { ServiceException } from '../../../common/exception/service-exception';
import { DeptService } from '../dept/dept.service';
import { PostService } from '../dept/post.service';
import { PermissionService } from '../permission/permission.service';
import { RoleService } from '../role/role.service';
import {
  UserProfileUpdatePasswordReqDto,
  UserProfileUpdateReqDto,
} from './user-profile.dto';
import { UserService } from './user.service';

@ApiTags('管理后台 - 用户个人中心')
@Controller('system/user/profile')
export class UserProfileController {
  constructor(
    private readonly userService: UserService,
    private readonly deptService: DeptService,
    private readonly postService: PostService,
    private readonly permissionService: PermissionService,
    private readonly roleService: RoleService,
  ) {}

  @Get('get')
  @ApiOperation({ summary: '获得登录用户信息' })
  async getUserProfile() {
    const userId = this.getLoginUserId();
    const user = await this.userService.getUser(userId);
    if (!user) {
      return null;
    }
    const roleIds = await this.permissionService.getUserRoleIdListByUserId(userId);
    const roles = roleIds.length > 0 ? await this.roleService.getRoleList(roleIds) : [];
    const dept = user.dept_id !== null ? await this.deptService.getDept(user.dept_id) : null;
    const postIds = this.parsePostIds(user.post_ids);
    const posts = postIds.length > 0 ? await this.postService.getPostList(postIds, null) : null;
    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      email: user.email,
      mobile: user.mobile,
      sex: user.sex,
      avatar: user.avatar,
      loginIp: user.login_ip,
      loginDate: user.login_date,
      createTime: user.create_time,
      roles: roles.map((role) => ({ id: role.id, name: role.name })),
      dept: dept ? { id: dept.id, name: dept.name, parentId: dept.parent_id } : null,
      posts: posts ? posts.map((post) => ({ id: post.id, name: post.name })) : null,
    };
  }

  @Put('update')
  @ApiOperation({ summary: '修改用户个人信息' })
  async updateUserProfile(@Body() reqVO: UserProfileUpdateReqDto) {
    await this.userService.updateUserProfile(this.getLoginUserId(), reqVO);
    return true;
  }

  @Put('update-password')
  @HttpCode(200)
  @ApiOperation({ summary: '修改用户个人密码' })
  async updateUserProfilePassword(@Body() reqVO: UserProfileUpdatePasswordReqDto) {
    await this.userService.updateUserPasswordByOld(
      this.getLoginUserId(),
      reqVO.oldPassword,
      reqVO.newPassword,
    );
    return true;
  }

  private getLoginUserId(): bigint {
    const userId = RequestContext.getLoginUserId();
    if (userId === undefined) {
      throw new ServiceException(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    return userId;
  }

  private parsePostIds(value: string | null | undefined): bigint[] {
    if (!value) {
      return [];
    }
    try {
      const parsed = JSON.parse(value) as unknown;
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0)
        .map((item) => BigInt(item));
    } catch {
      return [];
    }
  }
}
