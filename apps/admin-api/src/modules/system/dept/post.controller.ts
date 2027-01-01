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
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { OperateLog } from '../../../common/decorator/operate-log.decorator';
import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DictService } from '../dict/dict.service';
import { toPostRespVo, toPostSimpleRespVo } from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import { PostPageReqDto, PostSaveReqDto } from './post.dto';
import { PostService } from './post.service';

@ApiTags('管理后台 - 岗位')
@Controller('system/post')
export class PostController {
  constructor(
    private readonly postService: PostService,
    private readonly dictService: DictService,
  ) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:post:create')
  @OperateLog('岗位管理', '创建岗位')
  @ApiOperation({ summary: '创建岗位' })
  createPost(@Body() reqVO: PostSaveReqDto) {
    return this.postService.createPost(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:post:update')
  @OperateLog('岗位管理', '修改岗位')
  @ApiOperation({ summary: '修改岗位' })
  async updatePost(@Body() reqVO: PostSaveReqDto) {
    await this.postService.updatePost(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:post:delete')
  @OperateLog('岗位管理', '删除岗位')
  @ApiOperation({ summary: '删除岗位' })
  @ApiQuery({ name: 'id', required: true, description: '岗位编号' })
  async deletePost(@Query('id') id?: string) {
    await this.postService.deletePost(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:post:delete')
  @OperateLog('岗位管理', '批量删除岗位')
  @ApiOperation({ summary: '批量删除岗位' })
  @ApiQuery({ name: 'ids', required: true, description: '岗位编号列表，逗号分隔' })
  async deletePostList(@Query('ids') ids?: string | string[]) {
    await this.postService.deletePostList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:post:query')
  @ApiOperation({ summary: '获得岗位信息' })
  @ApiQuery({ name: 'id', required: true, description: '岗位编号' })
  async getPost(@Query('id') id?: string) {
    const post = await this.postService.getPost(requireIdParam(id, 'id'));
    return post ? toPostRespVo(post) : null;
  }

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获取岗位全列表' })
  async getSimplePostList() {
    const list = await this.postService.getSimplePostList();
    return list.map((post) => toPostSimpleRespVo(post));
  }

  @Get('page')
  @PreAuthorize('system:post:query')
  @ApiOperation({ summary: '获得岗位分页列表' })
  async getPostPage(@Query() reqVO: PostPageReqDto) {
    const page = await this.postService.getPostPage(reqVO);
    return new PageResult(
      page.list.map((post) => toPostRespVo(post)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('system:post:export')
  @ApiOperation({ summary: '导出岗位 Excel' })
  async exportPostExcel(@Query() reqVO: PostPageReqDto, @Res() response: Response) {
    const list = await this.postService.getPostListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('common_status');
    const rows = list.map((post) => toPostRespVo(post));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '岗位序号', key: 'id', width: 12 },
      { header: '岗位名称', key: 'name', width: 20 },
      { header: '岗位编码', key: 'code', width: 20 },
      { header: '岗位排序', key: 'sort', width: 12 },
      {
        header: '状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
    ];
    const buffer = await buildExcelBuffer('岗位列表', columns, rows);
    sendExcel(response, '岗位数据.xls', buffer);
  }
}
