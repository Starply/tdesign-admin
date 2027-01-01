import { HttpException, Injectable, Logger } from '@nestjs/common';
import type { Request } from 'express';

import { RequestContext } from '../../common/context/request-context';
import { UserTypeEnum } from '../../common/enums/user-type.enum';
import { ServiceException } from '../../common/exception/service-exception';
import { stringifySensitive } from '../../common/utils/mask.util';
import { AppConfigService } from '../config/app-config.service';
import { PrismaService } from '../prisma/prisma.service';

/** 请求参数最大长度，与 infra_api_access_log.request_params 的 text 列对齐 */
const REQUEST_PARAMS_MAX_LENGTH = 8000;
/** 错误堆栈最大长度 */
const STACK_TRACE_MAX_LENGTH = 8000;
/** API 错误日志处理状态：未处理 */
const ERROR_LOG_PROCESS_STATUS_INIT = 0;

/** 一次请求的执行结果 */
export interface ApiLogResult {
  /** 业务返回码，成功为 0 */
  resultCode: number;
  resultMsg: string;
  /** 抛出的异常，没有异常时为 null */
  error: unknown;
}

/**
 * API 访问/错误日志写入服务，对应芋道 `ApiAccessLogInterceptor` 与 `GlobalExceptionHandler` 的落库逻辑。
 * 访问日志受 `yudao.access-log.enable` 开关与采样率控制，错误日志始终写入（同一开关关闭时也不写）。
 */
@Injectable()
export class ApiLogWriterService {
  private readonly logger = new Logger(ApiLogWriterService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfigService,
  ) {}

  /**
   * 判断本次请求是否需要写访问日志：
   * 错误请求与慢请求始终记录，其余按采样率记录，避免日志表膨胀。
   */
  private shouldRecordAccessLog(duration: number, hasError: boolean): boolean {
    const { enable, sampleRate, slowThresholdMs } = this.config.accessLog;
    if (!enable) {
      return false;
    }
    if (hasError || duration >= slowThresholdMs) {
      return true;
    }
    if (sampleRate >= 100) {
      return true;
    }
    return sampleRate > 0 && Math.random() * 100 < sampleRate;
  }

  /** 判断异常是否需要写错误日志：业务异常与 4xx 请求异常由调用方已知，不落库 */
  private shouldRecordErrorLog(error: unknown): boolean {
    if (!this.config.accessLog.enable) {
      return false;
    }
    if (error instanceof ServiceException) {
      return false;
    }
    if (error instanceof HttpException) {
      return error.getStatus() >= 500;
    }
    return true;
  }

  /** 写入访问日志与错误日志，异常不向外抛出，避免影响业务请求 */
  async record(request: Request, beginTime: Date, duration: number, result: ApiLogResult): Promise<void> {
    try {
      const hasError = result.error !== null && result.error !== undefined;
      if (this.shouldRecordAccessLog(duration, hasError)) {
        await this.writeAccessLog(request, beginTime, duration, result);
      }
      if (hasError && this.shouldRecordErrorLog(result.error)) {
        await this.writeErrorLog(request, beginTime, result.error);
      }
    } catch (error) {
      this.logger.warn(
        `API 日志写入失败：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async writeAccessLog(
    request: Request,
    beginTime: Date,
    duration: number,
    result: ApiLogResult,
  ): Promise<void> {
    const store = RequestContext.get();
    await this.prisma.client.infra_api_access_log.create({
      data: {
        trace_id: store?.traceId ?? '',
        user_id: store?.loginUser?.id ?? 0n,
        user_type: store?.loginUser?.userType ?? UserTypeEnum.ADMIN,
        application_name: this.config.app.name,
        request_method: request.method,
        request_url: request.originalUrl,
        request_params: this.buildRequestParams(request),
        response_body: null,
        user_ip: store?.ip ?? '',
        user_agent: store?.userAgent ?? '',
        begin_time: beginTime,
        end_time: new Date(beginTime.getTime() + duration),
        duration,
        result_code: result.resultCode,
        result_msg: result.resultMsg.slice(0, 512),
      },
    });
  }

  private async writeErrorLog(request: Request, exceptionTime: Date, error: unknown): Promise<void> {
    const store = RequestContext.get();
    const exception = error instanceof Error ? error : new Error(String(error));
    const location = this.parseStackLocation(exception);
    await this.prisma.client.infra_api_error_log.create({
      data: {
        trace_id: store?.traceId ?? '',
        user_id: store?.loginUser?.id ?? 0n,
        user_type: store?.loginUser?.userType ?? UserTypeEnum.ADMIN,
        application_name: this.config.app.name,
        request_method: request.method,
        request_url: request.originalUrl,
        request_params: this.buildRequestParams(request),
        user_ip: store?.ip ?? '',
        user_agent: store?.userAgent ?? '',
        exception_time: exceptionTime,
        exception_name: exception.name,
        exception_message: exception.message,
        exception_root_cause_message: this.findRootCauseMessage(exception),
        exception_stack_trace: (exception.stack ?? '').slice(0, STACK_TRACE_MAX_LENGTH),
        exception_class_name: location.className,
        exception_file_name: location.fileName,
        exception_method_name: location.methodName,
        exception_line_number: location.lineNumber,
        process_status: ERROR_LOG_PROCESS_STATUS_INIT,
        process_time: null,
        process_user_id: 0,
      },
    });
  }

  private buildRequestParams(request: Request): string {
    return stringifySensitive(
      { query: request.query, body: request.body },
      REQUEST_PARAMS_MAX_LENGTH,
    );
  }

  /** 逐层查找 cause 链上的根因提示 */
  private findRootCauseMessage(error: Error): string {
    let current: unknown = error;
    let message = error.message;
    for (let depth = 0; depth < 8; depth++) {
      const cause = (current as { cause?: unknown }).cause;
      if (!(cause instanceof Error)) {
        break;
      }
      message = cause.message;
      current = cause;
    }
    return message;
  }

  /** 解析堆栈首行，提取类名、方法名、文件名与行号，对应芋道 ExceptionUtil 的解析结果 */
  private parseStackLocation(error: Error): {
    className: string;
    methodName: string;
    fileName: string;
    lineNumber: number;
  } {
    const line = (error.stack ?? '')
      .split('\n')
      .map((item) => item.trim())
      .find((item) => item.startsWith('at '));
    if (!line) {
      return { className: error.name, methodName: '', fileName: '', lineNumber: 0 };
    }
    const matched = /^at\s+(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (!matched) {
      return { className: error.name, methodName: '', fileName: line.slice(0, 512), lineNumber: 0 };
    }
    const qualified = matched[1] ?? '';
    const dotIndex = qualified.lastIndexOf('.');
    return {
      className: dotIndex >= 0 ? qualified.slice(0, dotIndex) : qualified || error.name,
      methodName: dotIndex >= 0 ? qualified.slice(dotIndex + 1) : '',
      fileName: matched[2],
      lineNumber: Number.parseInt(matched[3], 10) || 0,
    };
  }
}
