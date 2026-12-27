import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PermitAll } from '../../../common/decorator/permit-all.decorator';
import { TenantIgnore } from '../../../common/decorator/tenant-ignore.decorator';
import { CommonStatusEnum } from '../../../common/enums/common-status.enum';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';
import { TenantService } from './tenant.service';

const WEBSITE_PATTERN = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

@ApiTags('管理后台 - 租户')
@Controller('system/tenant')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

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
}
