import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 定时任务分页查询，对应芋道 JobPageReqVO */
export class JobPageReqDto extends PageParam {
  /** 任务名称 */
  @IsOptional()
  @IsString()
  name?: string;

  /** 处理器名字 */
  @IsOptional()
  @IsString()
  handlerName?: string;

  /** 任务状态：1 开启，2 暂停 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}

/** 定时任务保存请求，对应芋道 JobSaveReqVO */
export class JobSaveReqDto {
  /** 任务编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 任务名称 */
  @IsNotEmpty({ message: '任务名称不能为空' })
  @IsString()
  name: string;

  /** 处理器名字 */
  @IsNotEmpty({ message: '处理器的名字不能为空' })
  @IsString()
  handlerName: string;

  /** 处理器参数 */
  @IsOptional()
  @IsString()
  handlerParam?: string;

  /** CRON 表达式 */
  @IsNotEmpty({ message: 'CRON 表达式不能为空' })
  @IsString()
  cronExpression: string;

  /** 重试次数 */
  @IsNotEmpty({ message: '重试次数不能为空' })
  @Type(() => Number)
  @IsInt()
  retryCount: number;

  /** 重试间隔（毫秒） */
  @IsNotEmpty({ message: '重试间隔不能为空' })
  @Type(() => Number)
  @IsInt()
  retryInterval: number;

  /** 监控超时时间（毫秒） */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  monitorTimeout?: number;
}

/** 定时任务日志分页查询，对应芋道 JobLogPageReqVO */
export class JobLogPageReqDto extends PageParam {
  /** 任务编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  jobId?: number;

  /** 处理器名字 */
  @IsOptional()
  @IsString()
  handlerName?: string;

  /** 开始执行时间 */
  @IsOptional()
  @IsString()
  beginTime?: string;

  /** 结束执行时间 */
  @IsOptional()
  @IsString()
  endTime?: string;

  /** 任务状态：0 运行中，1 成功，2 失败 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  status?: number;
}
