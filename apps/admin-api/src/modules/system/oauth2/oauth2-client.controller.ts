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
import { toOAuth2ClientRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { OAuth2ClientPageReqDto, OAuth2ClientSaveReqDto } from './oauth2-client.dto';
import { OAuth2ClientService } from './oauth2-client.service';

@ApiTags('管理后台 - OAuth2 客户端')
@Controller('system/oauth2-client')
export class OAuth2ClientController {
  constructor(private readonly oauth2ClientService: OAuth2ClientService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:oauth2-client:create')
  @OperateLog('OAuth2 客户端', '创建 OAuth2 客户端')
  @ApiOperation({ summary: '创建 OAuth2 客户端' })
  createOAuth2Client(@Body() reqVO: OAuth2ClientSaveReqDto) {
    return this.oauth2ClientService.createOAuth2Client(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:oauth2-client:update')
  @OperateLog('OAuth2 客户端', '更新 OAuth2 客户端')
  @ApiOperation({ summary: '更新 OAuth2 客户端' })
  async updateOAuth2Client(@Body() reqVO: OAuth2ClientSaveReqDto) {
    await this.oauth2ClientService.updateOAuth2Client(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:oauth2-client:delete')
  @OperateLog('OAuth2 客户端', '删除 OAuth2 客户端')
  @ApiOperation({ summary: '删除 OAuth2 客户端' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteOAuth2Client(@Query('id') id?: string) {
    await this.oauth2ClientService.deleteOAuth2Client(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:oauth2-client:delete')
  @OperateLog('OAuth2 客户端', '批量删除 OAuth2 客户端')
  @ApiOperation({ summary: '批量删除 OAuth2 客户端' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteOAuth2ClientList(@Query('ids') ids?: string | string[]) {
    await this.oauth2ClientService.deleteOAuth2ClientList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:oauth2-client:query')
  @ApiOperation({ summary: '获得 OAuth2 客户端' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getOAuth2Client(@Query('id') id?: string) {
    const client = await this.oauth2ClientService.getOAuth2Client(
      requireIdParam(id, 'id'),
    );
    return client ? toOAuth2ClientRespVo(client) : null;
  }

  @Get('page')
  @PreAuthorize('system:oauth2-client:query')
  @ApiOperation({ summary: '获得 OAuth2 客户端分页' })
  async getOAuth2ClientPage(@Query() reqVO: OAuth2ClientPageReqDto) {
    const page = await this.oauth2ClientService.getOAuth2ClientPage(reqVO);
    return new PageResult(
      page.list.map((client) => toOAuth2ClientRespVo(client)),
      page.total,
    );
  }
}
