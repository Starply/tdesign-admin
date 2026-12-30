import type {
  infra_api_access_log,
  infra_api_error_log,
  infra_codegen_column,
  infra_codegen_table,
  infra_config,
  infra_data_source_config,
  infra_file,
  infra_file_config,
  infra_job,
  infra_job_log,
} from '@prisma/client';

/** 参数配置响应，对应芋道 ConfigRespVO */
export function toConfigRespVo(config: infra_config) {
  return {
    id: config.id,
    category: config.category,
    name: config.name,
    key: config.config_key,
    value: config.value,
    type: config.type,
    visible: config.visible,
    remark: config.remark,
    createTime: config.create_time,
  };
}

/** 文件配置响应，对应芋道 FileConfigRespVO */
export function toFileConfigRespVo(fileConfig: infra_file_config) {
  return {
    id: fileConfig.id,
    name: fileConfig.name,
    storage: fileConfig.storage,
    master: fileConfig.master,
    config: parseConfigJson(fileConfig.config),
    remark: fileConfig.remark,
    createTime: fileConfig.create_time,
  };
}

/** 文件响应，对应芋道 FileRespVO */
export function toFileRespVo(file: infra_file) {
  return {
    id: file.id,
    configId: file.config_id,
    path: file.path,
    name: file.name,
    url: file.url,
    type: file.type,
    size: file.size,
    createTime: file.create_time,
  };
}

/** 数据源配置响应，对应芋道 DataSourceConfigRespVO（不返回密码） */
export function toDataSourceConfigRespVo(config: {
  id: bigint;
  name: string;
  url: string;
  username: string;
  createTime: Date | null;
}) {
  return {
    id: config.id,
    name: config.name,
    url: config.url,
    username: config.username,
    createTime: config.createTime,
  };
}

/** 定时任务响应，对应芋道 JobRespVO */
export function toJobRespVo(job: infra_job) {
  return {
    id: job.id,
    name: job.name,
    status: job.status,
    handlerName: job.handler_name,
    handlerParam: job.handler_param,
    cronExpression: job.cron_expression,
    retryCount: job.retry_count,
    retryInterval: job.retry_interval,
    monitorTimeout: job.monitor_timeout,
    createTime: job.create_time,
  };
}

/** 定时任务日志响应，对应芋道 JobLogRespVO */
export function toJobLogRespVo(jobLog: infra_job_log) {
  return {
    id: jobLog.id,
    jobId: jobLog.job_id,
    handlerName: jobLog.handler_name,
    handlerParam: jobLog.handler_param,
    executeIndex: jobLog.execute_index,
    beginTime: jobLog.begin_time,
    endTime: jobLog.end_time,
    duration: jobLog.duration,
    status: jobLog.status,
    result: jobLog.result,
    createTime: jobLog.create_time,
  };
}

/** API 访问日志响应，对应芋道 ApiAccessLogRespVO */
export function toApiAccessLogRespVo(log: infra_api_access_log) {
  return {
    id: log.id,
    traceId: log.trace_id,
    userId: log.user_id,
    userType: log.user_type,
    applicationName: log.application_name,
    requestMethod: log.request_method,
    requestUrl: log.request_url,
    requestParams: log.request_params,
    responseBody: log.response_body,
    userIp: log.user_ip,
    userAgent: log.user_agent,
    operateModule: log.operate_module,
    operateName: log.operate_name,
    operateType: log.operate_type,
    beginTime: log.begin_time,
    endTime: log.end_time,
    duration: log.duration,
    resultCode: log.result_code,
    resultMsg: log.result_msg,
    createTime: log.create_time,
  };
}

/** API 错误日志响应，对应芋道 ApiErrorLogRespVO */
export function toApiErrorLogRespVo(log: infra_api_error_log) {
  return {
    id: log.id,
    traceId: log.trace_id,
    userId: log.user_id,
    userType: log.user_type,
    applicationName: log.application_name,
    requestMethod: log.request_method,
    requestUrl: log.request_url,
    requestParams: log.request_params,
    userIp: log.user_ip,
    userAgent: log.user_agent,
    exceptionTime: log.exception_time,
    exceptionName: log.exception_name,
    exceptionMessage: log.exception_message,
    exceptionRootCauseMessage: log.exception_root_cause_message,
    exceptionStackTrace: log.exception_stack_trace,
    exceptionClassName: log.exception_class_name,
    exceptionFileName: log.exception_file_name,
    exceptionMethodName: log.exception_method_name,
    exceptionLineNumber: log.exception_line_number,
    processStatus: log.process_status,
    processTime: log.process_time,
    processUserId: log.process_user_id,
    createTime: log.create_time,
  };
}

/** 代码生成表定义响应，对应芋道 CodegenTableRespVO */
export function toCodegenTableRespVo(table: infra_codegen_table) {
  return {
    id: table.id,
    scene: table.scene,
    tableName: table.table_name,
    tableComment: table.table_comment,
    remark: table.remark,
    moduleName: table.module_name,
    businessName: table.business_name,
    className: table.class_name,
    classComment: table.class_comment,
    author: table.author,
    templateType: table.template_type,
    frontType: table.front_type,
    parentMenuId: table.parent_menu_id,
    masterTableId: table.master_table_id,
    subJoinColumnId: table.sub_join_column_id,
    subJoinMany: table.sub_join_many,
    treeParentColumnId: table.tree_parent_column_id,
    treeNameColumnId: table.tree_name_column_id,
    dataSourceConfigId: table.data_source_config_id,
    createTime: table.create_time,
    updateTime: table.update_time,
  };
}

/** 代码生成字段定义响应，对应芋道 CodegenColumnRespVO */
export function toCodegenColumnRespVo(column: infra_codegen_column) {
  return {
    id: column.id,
    tableId: column.table_id,
    columnName: column.column_name,
    dataType: column.data_type,
    columnComment: column.column_comment,
    nullable: column.nullable,
    primaryKey: column.primary_key,
    ordinalPosition: column.ordinal_position,
    javaType: column.java_type,
    javaField: column.java_field,
    dictType: column.dict_type,
    example: column.example,
    createOperation: column.create_operation,
    updateOperation: column.update_operation,
    listOperation: column.list_operation,
    listOperationCondition: column.list_operation_condition,
    listOperationResult: column.list_operation_result,
    htmlType: column.html_type,
    createTime: column.create_time,
  };
}

/** 解析文件配置 JSON，容忍空串与非法 JSON */
export function parseConfigJson(value: string | null | undefined): Record<string, unknown> {
  if (!value) {
    return {};
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
