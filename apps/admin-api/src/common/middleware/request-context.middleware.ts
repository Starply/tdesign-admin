import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

import {
  HEADER_TENANT_ID,
  HEADER_TRACE_ID,
  HEADER_VISIT_TENANT_ID,
} from '../constant/constants';
import { createRequestContextStore, RequestContext } from '../context/request-context';
import { getHeaderString, parseBigIntHeader } from '../utils/header.util';

/**
 * 请求上下文中间件：解析 trace-id、tenant-id、visit-tenant-id 等请求头，写入 AsyncLocalStorage。
 * 在 main.ts 中通过 app.use 注册，保证 404 等未匹配路由也能获得上下文。
 */
/** 解析客户端 IP，与芋道 ServletUtils.getClientIP 保持一致：优先 X-Forwarded-For / X-Real-IP */
function resolveClientIp(req: Request): string {
  const forwarded = getHeaderString(req.headers['x-forwarded-for']);
  const raw = forwarded?.split(',')[0]?.trim() || getHeaderString(req.headers['x-real-ip']) || req.ip || '';
  return raw.startsWith('::ffff:') ? raw.slice('::ffff:'.length) : raw;
}

export function requestContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const traceId = getHeaderString(req.headers[HEADER_TRACE_ID]) ?? randomUUID();
  const store = createRequestContextStore({
    traceId,
    tenantId: parseBigIntHeader(req.headers[HEADER_TENANT_ID]),
    visitTenantId: parseBigIntHeader(req.headers[HEADER_VISIT_TENANT_ID]),
    startTime: Date.now(),
    method: req.method,
    url: req.originalUrl,
    ip: resolveClientIp(req),
    userAgent: getHeaderString(req.headers['user-agent']) ?? '',
  });

  res.setHeader(HEADER_TRACE_ID, traceId);
  (req as Request & { requestContext?: typeof store }).requestContext = store;
  RequestContext.run(store, () => next());
}
