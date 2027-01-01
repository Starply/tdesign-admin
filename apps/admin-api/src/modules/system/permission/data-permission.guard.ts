import { CanActivate, Injectable } from '@nestjs/common';

import { RequestContext } from '../../../common/context/request-context';
import { UserTypeEnum } from '../../../common/enums/user-type.enum';
import { DataPermissionService } from './data-permission.service';

/**
 * 数据权限守卫，对应芋道 `DeptDataPermissionRuleHandler` 的解析时机：
 * 在认证守卫之后、业务守卫之前解析当前登录用户的数据权限并写入请求上下文，
 * 由 Prisma 代理在查询时自动拼接 `dept_id` / 部门编号条件。
 */
@Injectable()
export class DataPermissionGuard implements CanActivate {
  constructor(private readonly dataPermissionService: DataPermissionService) {}

  async canActivate(): Promise<boolean> {
    const loginUser = RequestContext.getLoginUser();
    if (!loginUser || loginUser.userType !== UserTypeEnum.ADMIN) {
      return true;
    }
    const dataPermission = await this.dataPermissionService.getDeptDataPermission(loginUser.id);
    RequestContext.setDataPermission(dataPermission);
    return true;
  }
}
