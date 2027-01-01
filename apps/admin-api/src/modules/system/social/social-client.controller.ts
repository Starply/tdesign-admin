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
import { toSocialClientRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { SocialClientPageReqDto, SocialClientSaveReqDto } from './social-client.dto';
import { SocialClientService } from './social-client.service';

@ApiTags('管理后台 - 社交客户端')
@Controller('system/social-client')
export class SocialClientController {
  constructor(private readonly socialClientService: SocialClientService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:social-client:create')
  @OperateLog('社交客户端', '创建社交客户端')
  @ApiOperation({ summary: '创建社交客户端' })
  createSocialClient(@Body() reqVO: SocialClientSaveReqDto) {
    return this.socialClientService.createSocialClient(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:social-client:update')
  @OperateLog('社交客户端', '更新社交客户端')
  @ApiOperation({ summary: '更新社交客户端' })
  async updateSocialClient(@Body() reqVO: SocialClientSaveReqDto) {
    await this.socialClientService.updateSocialClient(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:social-client:delete')
  @OperateLog('社交客户端', '删除社交客户端')
  @ApiOperation({ summary: '删除社交客户端' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteSocialClient(@Query('id') id?: string) {
    await this.socialClientService.deleteSocialClient(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:social-client:delete')
  @OperateLog('社交客户端', '批量删除社交客户端')
  @ApiOperation({ summary: '批量删除社交客户端' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteSocialClientList(@Query('ids') ids?: string | string[]) {
    await this.socialClientService.deleteSocialClientList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:social-client:query')
  @ApiOperation({ summary: '获得社交客户端' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getSocialClient(@Query('id') id?: string) {
    const client = await this.socialClientService.getSocialClient(
      requireIdParam(id, 'id'),
    );
    return client ? toSocialClientRespVo(client) : null;
  }

  @Get('page')
  @PreAuthorize('system:social-client:query')
  @ApiOperation({ summary: '获得社交客户端分页' })
  async getSocialClientPage(@Query() reqVO: SocialClientPageReqDto) {
    const page = await this.socialClientService.getSocialClientPage(reqVO);
    return new PageResult(
      page.list.map((client) => toSocialClientRespVo(client)),
      page.total,
    );
  }
}
