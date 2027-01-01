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
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { PageResult } from '../../../common/pojo/page-result';
import {
  toTenantPackageRespVo,
  toTenantPackageSimpleRespVo,
} from '../mappers/system.mappers';
import { requireIdListParam, requireIdParam } from '../utils/system.util';
import {
  TenantPackagePageReqDto,
  TenantPackageSaveReqDto,
} from './tenant-package.dto';
import { TenantPackageService } from './tenant-package.service';

@ApiTags('管理后台 - 租户套餐')
@Controller('system/tenant-package')
export class TenantPackageController {
  constructor(private readonly tenantPackageService: TenantPackageService) {}

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:tenant-package:create')
  @OperateLog('租户套餐', '创建租户套餐')
  @ApiOperation({ summary: '创建租户套餐' })
  createTenantPackage(@Body() reqVO: TenantPackageSaveReqDto) {
    return this.tenantPackageService.createTenantPackage(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:tenant-package:update')
  @OperateLog('租户套餐', '更新租户套餐')
  @ApiOperation({ summary: '更新租户套餐' })
  async updateTenantPackage(@Body() reqVO: TenantPackageSaveReqDto) {
    await this.tenantPackageService.updateTenantPackage(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:tenant-package:delete')
  @OperateLog('租户套餐', '删除租户套餐')
  @ApiOperation({ summary: '删除租户套餐' })
  @ApiQuery({ name: 'id', required: true, description: '套餐编号' })
  async deleteTenantPackage(@Query('id') id?: string) {
    await this.tenantPackageService.deleteTenantPackage(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:tenant-package:delete')
  @OperateLog('租户套餐', '批量删除租户套餐')
  @ApiOperation({ summary: '批量删除租户套餐' })
  @ApiQuery({ name: 'ids', required: true, description: '套餐编号列表，逗号分隔' })
  async deleteTenantPackageList(@Query('ids') ids?: string | string[]) {
    await this.tenantPackageService.deleteTenantPackageList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:tenant-package:query')
  @ApiOperation({ summary: '获得租户套餐' })
  @ApiQuery({ name: 'id', required: true, description: '套餐编号' })
  async getTenantPackage(@Query('id') id?: string) {
    const tenantPackage = await this.tenantPackageService.getTenantPackage(
      requireIdParam(id, 'id'),
    );
    return tenantPackage ? toTenantPackageRespVo(tenantPackage) : null;
  }

  @Get('page')
  @PreAuthorize('system:tenant-package:query')
  @ApiOperation({ summary: '获得租户套餐分页' })
  async getTenantPackagePage(@Query() reqVO: TenantPackagePageReqDto) {
    const page = await this.tenantPackageService.getTenantPackagePage(reqVO);
    return new PageResult(
      page.list.map((tenantPackage) => toTenantPackageRespVo(tenantPackage)),
      page.total,
    );
  }

  @Get(['get-simple-list', 'simple-list'])
  @ApiOperation({ summary: '获取租户套餐精简信息列表' })
  async getTenantPackageSimpleList() {
    const list = await this.tenantPackageService.getTenantPackageListByStatus(
      CommonStatusEnum.ENABLE,
    );
    return list.map((tenantPackage) => toTenantPackageSimpleRespVo(tenantPackage));
  }
}
