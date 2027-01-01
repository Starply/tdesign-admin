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
import { toNoticeRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { NoticePageReqDto, NoticeSaveReqDto } from './notice.dto';
import { NoticeService } from './notice.service';

@ApiTags('管理后台 - 通知公告')
@Controller('system/notice')
export class NoticeController {
  constructor(private readonly noticeService: NoticeService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:notice:create')
  @OperateLog('通知公告', '创建通知公告')
  @ApiOperation({ summary: '创建通知公告' })
  createNotice(@Body() reqVO: NoticeSaveReqDto) {
    return this.noticeService.createNotice(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:notice:update')
  @OperateLog('通知公告', '修改通知公告')
  @ApiOperation({ summary: '修改通知公告' })
  async updateNotice(@Body() reqVO: NoticeSaveReqDto) {
    await this.noticeService.updateNotice(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:notice:delete')
  @OperateLog('通知公告', '删除通知公告')
  @ApiOperation({ summary: '删除通知公告' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async deleteNotice(@Query('id') id?: string) {
    await this.noticeService.deleteNotice(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:notice:delete')
  @OperateLog('通知公告', '批量删除通知公告')
  @ApiOperation({ summary: '批量删除通知公告' })
  @ApiQuery({ name: 'ids', required: true, description: '编号列表，逗号分隔' })
  async deleteNoticeList(@Query('ids') ids?: string | string[]) {
    await this.noticeService.deleteNoticeList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('page')
  @PreAuthorize('system:notice:query')
  @ApiOperation({ summary: '获取通知公告分页列表' })
  async getNoticePage(@Query() reqVO: NoticePageReqDto) {
    const page = await this.noticeService.getNoticePage(reqVO);
    return new PageResult(
      page.list.map((notice) => toNoticeRespVo(notice)),
      page.total,
    );
  }

  @Get('get')
  @PreAuthorize('system:notice:query')
  @ApiOperation({ summary: '获得通知公告' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  async getNotice(@Query('id') id?: string) {
    const notice = await this.noticeService.getNotice(requireIdParam(id, 'id'));
    return notice ? toNoticeRespVo(notice) : null;
  }

  @Post('push')
  @HttpCode(200)
  @PreAuthorize('system:notice:update')
  @OperateLog('通知公告', '推送通知公告')
  @ApiOperation({ summary: '推送通知公告（WebSocket 或 SSE）' })
  @ApiQuery({ name: 'id', required: true, description: '编号' })
  @ApiQuery({
    name: 'transport',
    required: false,
    description: '推送方式，可选 WEBSOCKET、SSE；为空时使用 WEBSOCKET',
  })
  async pushNotice(@Query('id') id?: string, @Query('transport') transport?: string) {
    await this.noticeService.pushNotice(
      requireIdParam(id, 'id'),
      transport || 'WEBSOCKET',
    );
    return true;
  }
}
