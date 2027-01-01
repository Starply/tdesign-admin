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
import { PermitAll } from '../../../common/decorator/permit-all.decorator';
import { TenantIgnore } from '../../../common/decorator/tenant-ignore.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { PageResult } from '../../../common/pojo/page-result';
import {
  buildExcelBuffer,
  sendExcel,
  type ExcelColumn,
} from '../../../common/utils/excel.util';
import { DictService } from '../dict/dict.service';
import { toTenantRespVo } from '../mappers/system.mappers';
import {
  formatDateTime,
  requireIdListParam,
  requireIdParam,
} from '../utils/system.util';
import { TenantPageReqDto, TenantSaveReqDto } from './tenant.dto';
import { TenantService } from './tenant.service';

const WEBSITE_PATTERN = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

@ApiTags('管理后台 - 租户')
@Controller('system/tenant')
export class TenantController {
  constructor(
    private readonly tenantService: TenantService,
    private readonly dictService: DictService,
  ) {}

  @Get('get-id-by-name')
  @PermitAll()
  @TenantIgnore()
  @ApiOperation({ summary: '使用租户名，获得租户编号' })
  async getTenantIdByName(@Query('name') name?: string) {
    if (!name) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, "请求参数不正确:缺少请求参数 'name'");
    }
    const tenant = await this.tenantService.getTenantByName(name);
    return tenant ? tenant.id : null;
  }

  @Get('simple-list')
  @PermitAll()
  @TenantIgnore()
  @ApiOperation({ summary: '获取租户精简信息列表' })
  async getTenantSimpleList() {
    const list = await this.tenantService.getTenantListByStatus(CommonStatusEnum.ENABLE);
    return list.map((tenant) => ({ id: tenant.id, name: tenant.name }));
  }

  @Get('get-by-website')
  @PermitAll()
  @TenantIgnore()
  @ApiOperation({ summary: '使用域名，获得租户信息' })
  async getTenantByWebsite(@Query('website') website?: string) {
    if (!website) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, "请求参数不正确:缺少请求参数 'website'");
    }
    if (!WEBSITE_PATTERN.test(website)) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, '请求参数不正确:网站域名格式不正确');
    }
    const tenant = await this.tenantService.getTenantByWebsite(website);
    if (!tenant || tenant.status === CommonStatusEnum.DISABLE) {
      return null;
    }
    // 与 Java TenantRespVO 序列化字段保持一致，其余字段为 null
    return {
      id: tenant.id,
      name: tenant.name,
      contactName: null,
      contactMobile: null,
      status: null,
      websites: null,
      packageId: null,
      expireTime: null,
      accountCount: null,
      createTime: null,
    };
  }

  @Post('create')
  @HttpCode(200)
  @PreAuthorize('system:tenant:create')
  @OperateLog('租户管理', '创建租户')
  @ApiOperation({ summary: '创建租户' })
  createTenant(@Body() reqVO: TenantSaveReqDto) {
    return this.tenantService.createTenant(reqVO);
  }

  @Put('update')
  @PreAuthorize('system:tenant:update')
  @OperateLog('租户管理', '更新租户')
  @ApiOperation({ summary: '更新租户' })
  async updateTenant(@Body() reqVO: TenantSaveReqDto) {
    await this.tenantService.updateTenant(reqVO);
    return true;
  }

  @Delete('delete')
  @PreAuthorize('system:tenant:delete')
  @OperateLog('租户管理', '删除租户')
  @ApiOperation({ summary: '删除租户' })
  @ApiQuery({ name: 'id', required: true, description: '租户编号' })
  async deleteTenant(@Query('id') id?: string) {
    await this.tenantService.deleteTenant(requireIdParam(id, 'id'));
    return true;
  }

  @Delete('delete-list')
  @PreAuthorize('system:tenant:delete')
  @OperateLog('租户管理', '批量删除租户')
  @ApiOperation({ summary: '批量删除租户' })
  @ApiQuery({ name: 'ids', required: true, description: '租户编号列表，逗号分隔' })
  async deleteTenantList(@Query('ids') ids?: string | string[]) {
    await this.tenantService.deleteTenantList(requireIdListParam(ids, 'ids'));
    return true;
  }

  @Get('get')
  @PreAuthorize('system:tenant:query')
  @ApiOperation({ summary: '获得租户' })
  @ApiQuery({ name: 'id', required: true, description: '租户编号' })
  async getTenant(@Query('id') id?: string) {
    const tenant = await this.tenantService.getTenant(requireIdParam(id, 'id'));
    return tenant ? toTenantRespVo(tenant) : null;
  }

  @Get('page')
  @PreAuthorize('system:tenant:query')
  @ApiOperation({ summary: '获得租户分页' })
  async getTenantPage(@Query() reqVO: TenantPageReqDto) {
    const page = await this.tenantService.getTenantPage(reqVO);
    return new PageResult(
      page.list.map((tenant) => toTenantRespVo(tenant)),
      page.total,
    );
  }

  @Get('export-excel')
  @PreAuthorize('system:tenant:export')
  @ApiOperation({ summary: '导出租户 Excel' })
  async exportTenantExcel(@Query() reqVO: TenantPageReqDto, @Res() response: Response) {
    const list = await this.tenantService.getTenantListByFilters(reqVO);
    const statusLabels = await this.dictService.getDictLabelMap('common_status');
    const rows = list.map((tenant) => toTenantRespVo(tenant));
    type Row = (typeof rows)[number];
    const columns: ExcelColumn<Row>[] = [
      { header: '租户编号', key: 'id', width: 12 },
      { header: '租户名', key: 'name', width: 24 },
      { header: '联系人', key: 'contactName', width: 16 },
      { header: '联系手机', key: 'contactMobile', width: 18 },
      {
        header: '状态',
        key: 'status',
        width: 12,
        value: (row) => statusLabels.get(String(row.status)) ?? String(row.status),
      },
      {
        header: '创建时间',
        key: 'createTime',
        width: 22,
        value: (row) => formatDateTime(row.createTime),
      },
    ];
    const buffer = await buildExcelBuffer('数据', columns, rows);
    sendExcel(response, '租户.xls', buffer);
  }
}
