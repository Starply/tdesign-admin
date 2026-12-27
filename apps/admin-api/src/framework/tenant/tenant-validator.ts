/**
 * 租户合法性校验器，由 system 模块的 TenantService 实现并注入，
 * 供框架层 TenantGuard 在请求进入业务逻辑前校验租户是否存在、开启、未过期。
 */
export abstract class TenantValidator {
  /** 校验租户是否合法，不合法时抛出业务异常 */
  abstract validTenant(tenantId: bigint): Promise<void>;
}
