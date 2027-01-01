import { Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { system_oauth2_client } from '@prisma/client';

import type { LoginUser } from '../../../common/context/request-context';
import { RequestContext } from '../../../common/context/request-context';
import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { SystemErrorCodeConstants } from '../system-error-code.constants';
import { OAuth2ApproveService } from './oauth2-approve.service';
import { OAuth2ClientService } from './oauth2-client.service';
import { OAuth2CodeService } from './oauth2-code.service';
import { OAuth2TokenService } from './oauth2-token.service';

/** 授权页信息，对应芋道 OAuth2OpenAuthorizeInfoRespVO */
interface OAuth2OpenAuthorizeInfoRespVo {
  client: { name: string; logo: string };
  scopes: Array<{ key: string; value: boolean }>;
}

/** 授权响应类型与客户端授权类型的映射，对应芋道 OAuth2GrantTypeEnum */
const RESPONSE_TYPE_GRANT_TYPE: Record<string, string> = {
  code: 'authorization_code',
  token: 'implicit',
};

/**
 * OAuth2 授权 Controller，对应芋道 `OAuth2OpenController` 的授权部分。
 * 供 `/sso` 授权页使用：先查询授权信息，再由用户同意/拒绝后跳回 `redirect_uri`。
 */
@ApiTags('管理后台 - OAuth2.0 认证')
@Controller('system/oauth2')
export class OAuth2OpenController {
  constructor(
    private readonly oauth2ClientService: OAuth2ClientService,
    private readonly oauth2ApproveService: OAuth2ApproveService,
    private readonly oauth2CodeService: OAuth2CodeService,
    private readonly oauth2TokenService: OAuth2TokenService,
  ) {}

  @Get('authorize')
  @ApiOperation({ summary: '获得授权信息' })
  @ApiQuery({ name: 'clientId', required: true, description: '客户端编号' })
  async authorize(@Query('clientId') clientId?: string): Promise<OAuth2OpenAuthorizeInfoRespVo> {
    const loginUser = this.getLoginUser();
    if (!clientId) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        "请求参数不正确:缺少请求参数 'clientId'",
      );
    }
    const client = await this.oauth2ClientService.validOAuthClient(clientId);
    const scopes = await Promise.all(
      this.parseJsonArray(client.scopes).map(async (scope) => ({
        key: scope,
        value: await this.oauth2ApproveService.checkForPreApproval(
          loginUser.id,
          loginUser.userType,
          clientId,
          [scope],
        ),
      })),
    );
    return {
      client: { name: client.name, logo: client.logo },
      scopes,
    };
  }

  @Post('authorize')
  @HttpCode(200)
  @ApiOperation({ summary: '申请授权，同意或拒绝后返回重定向地址' })
  @ApiQuery({ name: 'response_type', required: true, description: '响应类型：code / token' })
  @ApiQuery({ name: 'client_id', required: true, description: '客户端编号' })
  @ApiQuery({ name: 'redirect_uri', required: true, description: '重定向地址' })
  @ApiQuery({ name: 'state', required: false, description: '状态值，原样回传' })
  @ApiQuery({ name: 'auto_approve', required: false, description: '是否自动授权' })
  @ApiQuery({ name: 'scope', required: false, description: '授权范围，JSON 格式的 scope -> 是否同意' })
  async approveOrRejectAuthorize(
    @Query('response_type') responseType?: string,
    @Query('client_id') clientId?: string,
    @Query('redirect_uri') redirectUri?: string,
    @Query('state') state?: string,
    @Query('auto_approve') autoApprove?: string,
    @Query('scope') scope?: string,
  ): Promise<string | null> {
    const loginUser = this.getLoginUser();
    if (!responseType || !clientId || !redirectUri) {
      throw exception0(
        GlobalErrorCodeConstants.BAD_REQUEST.code,
        '请求参数不正确:缺少 response_type、client_id 或 redirect_uri',
      );
    }
    // 1. 校验客户端、响应类型与重定向地址
    const client = await this.oauth2ClientService.validOAuthClient(clientId);
    const grantType = RESPONSE_TYPE_GRANT_TYPE[responseType];
    if (!grantType || !this.parseJsonArray(client.authorized_grant_types).includes(grantType)) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_AUTHORIZED_GRANT_TYPE_NOT_EXISTS);
    }
    this.validateRedirectUri(client, redirectUri);
    // 2. 校验 scope 是否超出客户端配置的范围，并筛出用户同意的 scope
    const scopes = this.parseScopes(scope);
    const clientScopes = this.parseJsonArray(client.scopes);
    const requestedScopes = Object.keys(scopes);
    if (requestedScopes.some((item) => !clientScopes.includes(item))) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_SCOPE_OVER);
    }
    const approvedScopes = requestedScopes.filter((item) => scopes[item]);
    // 3. 处理自动授权：不满足预授权条件时返回 null，由前端展示授权页
    if (autoApprove === 'true') {
      const preApproved = await this.oauth2ApproveService.checkForPreApproval(
        loginUser.id,
        loginUser.userType,
        clientId,
        requestedScopes,
      );
      if (!preApproved) {
        return null;
      }
    } else {
      // 记录授权结果后，仅校验用户本次同意的 scope，未勾选的 scope 视为拒绝
      await this.oauth2ApproveService.updateAfterApproval(
        loginUser.id,
        loginUser.userType,
        clientId,
        scopes,
      );
      if (approvedScopes.length === 0) {
        return null;
      }
      const approved = await this.oauth2ApproveService.checkForPreApproval(
        loginUser.id,
        loginUser.userType,
        clientId,
        approvedScopes,
      );
      if (!approved) {
        return null;
      }
    }
    if (approvedScopes.length === 0) {
      return null;
    }
    // 4. 按响应类型签发授权码或访问令牌，并拼接重定向地址
    if (responseType === 'code') {
      const code = await this.oauth2CodeService.createAuthorizationCode(
        loginUser.id,
        loginUser.userType,
        clientId,
        approvedScopes,
        redirectUri,
        state,
      );
      return this.buildRedirectUrl(redirectUri, { code: code.code, state });
    }
    const accessToken = await this.oauth2TokenService.createAccessToken(
      loginUser.id,
      loginUser.userType,
      clientId,
      approvedScopes,
    );
    return this.buildRedirectUrl(redirectUri, {
      access_token: accessToken.access_token,
      token_type: 'bearer',
      expires_in: String(
        Math.max(0, Math.floor((accessToken.expires_time.getTime() - Date.now()) / 1000)),
      ),
      state,
    });
  }

  private getLoginUser(): LoginUser {
    const loginUser = RequestContext.getLoginUser();
    if (!loginUser) {
      throw exception0(
        GlobalErrorCodeConstants.UNAUTHORIZED.code,
        GlobalErrorCodeConstants.UNAUTHORIZED.msg,
      );
    }
    return loginUser;
  }

  /** 校验 redirect_uri 是否在客户端配置的地址中，支持 `*` 通配符 */
  private validateRedirectUri(client: system_oauth2_client, redirectUri: string): void {
    const redirectUris = this.parseJsonArray(client.redirect_uris);
    const matched = redirectUris.some((item) => {
      if (!item.includes('*')) {
        return item === redirectUri;
      }
      const pattern = item
        .split('*')
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('.*');
      return new RegExp(`^${pattern}$`).test(redirectUri);
    });
    if (!matched) {
      throw exception(SystemErrorCodeConstants.OAUTH2_CLIENT_REDIRECT_URI_NOT_MATCH, redirectUri);
    }
  }

  /** 解析 `scope` 参数（JSON 格式的 scope -> 是否同意），兼容逗号分隔写法 */
  private parseScopes(value?: string): Record<string, boolean> {
    if (!value) {
      return {};
    }
    const text = value.trim();
    if (!text) {
      return {};
    }
    if (!text.startsWith('{')) {
      return Object.fromEntries(
        text
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
          .map((item) => [item, true]),
      );
    }
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return Object.fromEntries(
        Object.entries(parsed).map(([key, item]) => [key, item === true || item === 'true']),
      );
    } catch {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, '请求参数不正确:scope 不是合法的 JSON');
    }
  }

  /** 解析数据库中 JSON 数组格式的字段（scopes / redirect_uris / authorized_grant_types） */
  private parseJsonArray(value: string | null | undefined): string[] {
    if (!value) {
      return [];
    }
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }

  /** 拼接重定向地址，等价于芋道 OAuth2OpenController#buildRedirectUrl */
  private buildRedirectUrl(redirectUri: string, params: Record<string, string | undefined>): string {
    const url = new URL(redirectUri);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value);
      }
    }
    return url.toString();
  }
}
