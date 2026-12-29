import type {
  infra_config,
  infra_data_source_config,
  infra_file,
  infra_file_config,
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
