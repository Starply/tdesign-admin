import { Injectable } from '@nestjs/common';

/** 定时任务处理函数：入参为任务配置的 handlerParam，返回值写入任务日志的 result */
export type JobHandlerFn = (handlerParam: string | null) => Promise<string> | string;

/**
 * 定时任务处理器注册表，对应芋道 JobHandler 接口 + Spring Bean 名称的映射关系。
 * Node 端没有 Spring 容器，处理器需在启动时显式注册，未注册的处理器不会被调度。
 */
@Injectable()
export class JobHandlerRegistry {
  private readonly handlers = new Map<string, JobHandlerFn>();

  /** 注册处理器；同名重复注册时覆盖 */
  register(name: string, handler: JobHandlerFn): void {
    this.handlers.set(name, handler);
  }

  /** 判断处理器是否已注册 */
  has(name: string): boolean {
    return this.handlers.has(name);
  }

  /** 获得处理器 */
  get(name: string): JobHandlerFn | undefined {
    return this.handlers.get(name);
  }

  /** 全部已注册的处理器名称 */
  names(): string[] {
    return [...this.handlers.keys()].sort();
  }
}
