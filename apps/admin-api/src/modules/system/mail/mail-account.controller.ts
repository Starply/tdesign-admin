import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  toMailAccountRespVo,
  toMailAccountSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { MailAccountPageReqDto, MailAccountSaveReqDto } from './mail-account.dto';
import { MailAccountService } from './mail-account.service';

@ApiTags('管理后台 - 邮箱账号')
@Controller('system/mail-account')
export class MailAccountController {
  constructor(private readonly mailAccountService: MailAccountService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:mail-account:create')
  @OperateLog('邮箱账号', '创建邮箱账号')
  @ApiOperation({ summary: '创建邮箱账号' })
  createMailAccount(@Body() reqVO: MailAccountSaveReqDto) {
    return this.mailAccountService.createMailAccount(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:mail-account:update')
  @OperateLog('邮箱账号', '修改邮箱账号')
  @ApiOperation({ summary: '修改邮箱账号' })
  async updateMailAccount(@Body() reqVO: MailAccountSaveReqDto) {
    await this.mailAccountService.updateMailAccount(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:mail-account:delete')
  @OperateLog('邮箱账号', '删除邮箱账号')
  @ApiOperation({ summary: '删除邮箱账号' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteMailAccount(@Query('id') id?: string) {
    await this.mailAccountService.deleteMailAccount(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:mail-account:delete')
  @OperateLog('邮箱账号', '批量删除邮箱账号')
  @ApiOperation({ summary: '批量删除邮箱账号' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteMailAccountList(@Query('ids') ids?: string | string[]) {
    await this.mailAccountService.deleteMailAccountList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:mail-account:query')
  @ApiOperation({ summary: '获得邮箱账号' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getMailAccount(@Query('id') id?: string) {
    const account = await this.mailAccountService.getMailAccount(
      requireIdParam(id, 'id'),
    );
    return account ? toMailAccountRespVo(account) : null;
  }

  @Get('page')
  @PreAuthorize('system:mail-account:query')
  @ApiOperation({ summary: '获得邮箱账号分页' })
  async getMailAccountPage(@Query() reqVO: MailAccountPageReqDto) {
    const page = await this.mailAccountService.getMailAccountPage(reqVO);
    return new PageResult(
      page.list.map((account) => toMailAccountRespVo(account)),
      page.total,
    );
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获得邮箱账号精简列表' })
  async getSimpleMailAccountList() {
    const list = await this.mailAccountService.getMailAccountList();
    return list.map((account) => toMailAccountSimpleRespVo(account));
  }
}
