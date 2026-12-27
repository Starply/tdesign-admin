import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { toPostSimpleRespVo } from '../mappers/system.mappers';
import { PostService } from './post.service';

@ApiTags('管理后台 - 岗位')
@Controller('system/post')
export class PostController {
  constructor(private readonly postService: PostService) {}

  @Get(['list-all-simple', 'simple-list'])
  @ApiOperation({ summary: '获取岗位全列表' })
  async getSimplePostList() {
    const list = await this.postService.getSimplePostList();
    return list.map((post) => toPostSimpleRespVo(post));
  }
}
