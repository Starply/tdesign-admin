import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DeptService } from '../dept/dept.service';
import { DictService } from '../dict/dict.service';
import {
  toUserRespVo,
  toUserSimpleRespVo,
} from '../mappers/system.mappers';
import {
  formatDateTime,
  requireIdListParam,
  requireIdParam,
} from '../utils/system.util';
import { UserPageReqDto, UserSaveReqDto, UserUpdatePasswordReqDto, UserUpdateStatusReqDto } from './user.dto';
import { buildUserImportTemplate, parseUserImportFile } from './user.excel';
import { UserService } from './user.service';

@ApiTags('管理后台 - 用户')
@Controller('system/user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly deptService: DeptService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:user:create')
  @OperateLog('用户管理', '新增用户')
  @ApiOperation({ summary: '新增用户' })
  createUser(@Body() reqVO: UserSaveReqDto) {
    return this.userService.createUser(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:user:update')
  @OperateLog('用户管理', '修改用户')
  @ApiOperation({ summary: '修改用户' })
  async updateUser(@Body() reqVO: UserSaveReqDto) {
    await this.userService.updateUser(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:user:delete')
  @OperateLog('用户管理', '删除用户')
  @ApiOperation({ summary: '删除用户' })
  async deleteUser(@Query('id') id?: string) {
    await this.userService.deleteUser(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:user:delete')
  @OperateLog('用户管理', '批量删除用户')
  @ApiOperation({ summary: '批量删除用户' })
  async deleteUserList(@Query('ids') ids?: string | string[]) {
    await this.userService.deleteUserList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Put('update-password')
  @PreAuthorize('system:user:update-password')
  @OperateLog('用户管理', '重置用户密码')
  @ApiOperation({ summary: '重置用户密码' })
  async updateUserPassword(@Body() reqVO: UserUpdatePasswordReqDto) {
    await this.userService.updateUserPassword(BigInt(reqVO.id), reqVO.password);
    return true;
  }

  @Put('update-status')
  @PreAuthorize('system:user:update')
  @OperateLog('用户管理', '修改用户状态')
  @ApiOperation({ summary: '修改用户状态' })
  async updateUserStatus(@Body() reqVO: UserUpdateStatusReqDto) {
    await this.userService.updateUserStatus(BigInt(reqVO.id), reqVO.status);
    return true;
  }

  @Get('page')
  @PreAuthorize('system:user:query')
  @ApiOperation({ summary: '获得用户分页' })
  async getUserPage(@Query() reqVO: UserPageReqDto) {
    const page = await this.userService.getUserPage(reqVO);
    const deptMap = await this.deptService.getDeptMap(page.list.map((user) => user.dept_id));
    return new PageResult(
      page.list.map((user) => toUserRespVo(user, deptMap)),
      page.total,
    );
  }

  @Get('list')
  @PreAuthorize('system:user:query')
  @ApiOperation({ summary: '获得用户列表' })
  async getUserList(@Query('ids') ids?: string | string[]) {
    const list = await this.userService.getUserList(requireIdListParam(ids, 'ids'));
    const deptMap = await this.deptService.getDeptMap(list.map((user) => user.dept_id));
    return list.map((user) => toUserRespVo(user, deptMap));
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得用户精简列表' })
  async getSimpleUserList(@Query('deptId') deptId?: string) {
    const parsedDeptId =
      deptId !== undefined && deptId !== '' && /^-?\d+$/.test(deptId) ? BigInt(deptId) : undefined;
    const list = await this.userService.getUserListByStatus(
      CommonStatusEnum.ENABLE,
      parsedDeptId,
    );
    const deptMap = await this.deptService.getDeptMap(list.map((user) => user.dept_id));
    return list.map((user) => toUserSimpleRespVo(user, deptMap));
  }

  @Get('get')
  @PreAuthorize('system:user:query')
  @ApiOperation({ summary: '获得用户信息' })
  async getUser(@Query('id') id?: string) {
    const user = await this.userService.getUser(requireIdParam(id, 'id'));
    if (!user) {
      return null;
    }
    const deptMap = await this.deptService.getDeptMap([user.dept_id]);
    return toUserRespVo(user, deptMap);
  }

  @Get('get-simple')
  @ApiOperation({ summary: '获得用户精简信息' })
  async getUserSimple(@Query('id') id?: string) {
    const user = await this.userService.getUser(requireIdParam(id, 'id'));
    if (!user) {
      return null;
    }
    const deptMap = await this.deptService.getDeptMap([user.dept_id]);
    return toUserSimpleRespVo(user, deptMap);
  }

  @Get('list-by-nickname')
  @ApiOperation({ summary: '根据用户昵称查询用户精简列表' })
  async getUserListByNickname(@Query('nickname') nickname?: string) {
    if (nickname === undefined || nickname === null) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'nickname'",
      );
    }
    if (!nickname.trim()) {
      return [];
    }
    const list = await this.userService.getUserListByNickname(nickname.trim());
    const deptMap = await this.deptService.getDeptMap(list.map((user) => user.dept_id));
    return list.map((user) => toUserSimpleRespVo(user, deptMap));
  }

  @Get('export-excel')
  @PreAuthorize('system:user:export')
  @ApiOperation({ summary: '导出用户 Excel' })
  async exportUsers(@Query() reqVO: UserPageReqDto, @Res() response: Response) {
    const list = await this.userService.getUserListByFilters(reqVO);
    const deptMap = await this.deptService.getDeptMap(list.map((user) => user.dept_id));
    const sexLabels = await this.dictService.getDictLabelMap('system_user_sex');
    const statusLabels = await this.dictService.getDictLabelMap('common_status');
    const rows = list.map((user) => toUserRespVo(user, deptMap));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '用户编号', key: 'id', width: 12 },
      { header: '用户名称', key: 'username', width: 20 },
      { header: '用户昵称', key: 'nickname', width: 20 },
      { header: '部门名称', key: 'deptName', width: 20 },
      { header: '用户邮箱', key: 'email', width: 26 },
      { header: '手机号码', key: 'mobile', width: 18 },
      {
        header: '用户性别',
        key: 'sex',
        width: 12,
        value: (row) => sexLabels.get(String(row.sex)) ?? String(row.sex),
      },
      {
        header: '帐号状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
      { header: '最后登录IP', key: 'loginIp', width: 20 },
      {
        header: '最后登录时间',
        key: 'loginDate',
        width: 22,
        value: (row) => formatDateTime(row.loginDate),
      },
    ];
    const buffer = await buildExcelBuffer('用户', columns, rows);
    sendExcel(response, '用户数据.xls', buffer);
  }

  @Get('get-import-template')
  @ApiOperation({ summary: '获得用户导入模板' })
  async importTemplate(@Res() response: Response) {
    const buffer = await buildUserImportTemplate();
    sendExcel(response, '用户导入模板.xls', buffer);
  }

  @Post('import')
  @HttpCode(200)
  @PreAuthorize('system:user:import')
  @OperateLog('用户管理', '导入用户')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: '导入用户' })
  async importUsers(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Query('updateSupport') updateSupport?: string,
  ) {
    const rows = file ? await parseUserImportFile(file.buffer) : [];
    const isUpdateSupport = ['true', '1', 'on', 'yes'].includes(
      String(updateSupport ?? '').toLowerCase(),
    );
    return this.userService.importUserList(rows, isUpdateSupport);
  }
}
