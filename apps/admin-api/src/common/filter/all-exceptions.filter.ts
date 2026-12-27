import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';

import { RequestContext } from '../context/request-context';
import { GlobalErrorCodeConstants } from '../exception/global-error-code.constants';
import { ServiceException } from '../exception/service-exception';
import { CommonResult } from '../pojo/common-result';

/** 忽略堆栈打印的业务提示 */
const IGNORE_ERROR_MESSAGES = new Set(['无效的刷新令牌']);

/**
 * 全局异常过滤器。
 * 与芋道 GlobalExceptionHandler 保持一致：HTTP 状态码统一为 200，错误通过 CommonResult.code 表达。
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      throw exception;
    }
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const result = this.resolve(exception, request);

    if (!response.headersSent) {
      // 芋道后端所有业务异常均返回 HTTP 200，前端依据 body.code 判断结果
      response.status(HttpStatus.OK).json(result);
    }
  }

  private resolve(exception: unknown, request: Request): CommonResult<null> {
    if (exception instanceof ServiceException) {
      return this.handleServiceException(exception, request);
    }
    if (exception instanceof HttpException) {
      return this.handleHttpException(exception, request);
    }
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.error(
        `[${this.getTraceId()}] Prisma 已知异常 ${exception.code}：${exception.message}`,
        exception.stack,
      );
      return CommonResult.error(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR);
    }
    if (
      exception instanceof Prisma.PrismaClientValidationError ||
      exception instanceof Prisma.PrismaClientInitializationError ||
      exception instanceof Prisma.PrismaClientUnknownRequestError
    ) {
      this.logger.error(
        `[${this.getTraceId()}] Prisma 异常：${exception.message}`,
        exception.stack,
      );
      return CommonResult.error(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR);
    }

    const error = exception instanceof Error ? exception : new Error(String(exception));
    this.logger.error(
      `[${this.getTraceId()}] 请求 ${request.method} ${request.originalUrl} 发生未捕获异常：${error.message}`,
      error.stack,
    );
    return CommonResult.error(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR);
  }

  private handleServiceException(exception: ServiceException, request: Request): CommonResult<null> {
    // 与芋道一致：错误码为成功码时按系统异常兜底
    if (CommonResult.isSuccess({ code: exception.code })) {
      this.logger.error(`[${this.getTraceId()}] ServiceException 使用了成功错误码`, exception.stack);
      return CommonResult.error(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR);
    }
    if (!IGNORE_ERROR_MESSAGES.has(exception.message)) {
      this.logger.warn(
        `[${this.getTraceId()}] 业务异常 ${exception.code}：${exception.message}（${request.method} ${request.originalUrl}）`,
      );
    }
    return CommonResult.error(exception.code, exception.message);
  }

  private handleHttpException(exception: HttpException, request: Request): CommonResult<null> {
    const status = exception.getStatus();
    const message = this.extractMessage(exception);

    switch (status) {
      case HttpStatus.BAD_REQUEST: {
        const msg = message && message !== 'Bad Request' ? `请求参数不正确:${message}` : GlobalErrorCodeConstants.BAD_REQUEST.msg;
        return CommonResult.error(GlobalErrorCodeConstants.BAD_REQUEST.code, msg);
      }
      case HttpStatus.UNAUTHORIZED:
        return CommonResult.error(GlobalErrorCodeConstants.UNAUTHORIZED);
      case HttpStatus.FORBIDDEN:
        return CommonResult.error(GlobalErrorCodeConstants.FORBIDDEN);
      case HttpStatus.NOT_FOUND:
        return CommonResult.error(
          GlobalErrorCodeConstants.NOT_FOUND.code,
          `请求地址不存在:${request.originalUrl}`,
        );
      case HttpStatus.METHOD_NOT_ALLOWED:
        return CommonResult.error(
          GlobalErrorCodeConstants.METHOD_NOT_ALLOWED.code,
          `请求方法不正确:${message ?? exception.message}`,
        );
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return CommonResult.error(
          GlobalErrorCodeConstants.BAD_REQUEST.code,
          '上传文件过大，请调整后重试',
        );
      case HttpStatus.UNSUPPORTED_MEDIA_TYPE:
        return CommonResult.error(
          GlobalErrorCodeConstants.BAD_REQUEST.code,
          `请求类型不正确:${message ?? exception.message}`,
        );
      case HttpStatus.TOO_MANY_REQUESTS:
        return CommonResult.error(GlobalErrorCodeConstants.TOO_MANY_REQUESTS);
      default: {
        if (status >= 500) {
          this.logger.error(
            `[${this.getTraceId()}] 请求 ${request.method} ${request.originalUrl} 发生 HTTP ${status} 异常：${message ?? exception.message}`,
            exception.stack,
          );
          return CommonResult.error(GlobalErrorCodeConstants.INTERNAL_SERVER_ERROR);
        }
        return CommonResult.error(
          GlobalErrorCodeConstants.BAD_REQUEST.code,
          message && message !== exception.message
            ? `请求参数不正确:${message}`
            : (message ?? GlobalErrorCodeConstants.BAD_REQUEST.msg),
        );
      }
    }
  }

  private extractMessage(exception: HttpException): string | undefined {
    const response = exception.getResponse();
    if (typeof response === 'string') {
      return response;
    }
    if (response && typeof response === 'object') {
      const message = (response as { message?: unknown }).message;
      if (Array.isArray(message)) {
        return typeof message[0] === 'string' ? message[0] : undefined;
      }
      if (typeof message === 'string') {
        return message;
      }
    }
    return undefined;
  }

  private getTraceId(): string {
    return RequestContext.get()?.traceId ?? '-';
  }
}
