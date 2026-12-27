import { SetMetadata } from '@nestjs/common';

export const TENANT_IGNORE_KEY = 'tenant:ignore';

/**
 * 标记接口忽略多租户校验与租户过滤，等价于芋道 @TenantIgnore。
 * 未传 tenant-id 时，接口将不要求租户标识，且数据库查询不追加 tenant_id 条件。
 */
export const TenantIgnore = (): MethodDecorator & ClassDecorator => SetMetadata(TENANT_IGNORE_KEY, true);
