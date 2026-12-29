import { createHash } from 'node:crypto';
import path from 'node:path';

import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception, exception0 } from '../../../common/exception/service-exception.util';
import { InfraErrorCodeConstants } from '../infra-error-code.constants';

/** 存储器类型，对应芋道 FileStorageEnum */
export const FILE_STORAGE = {
  DB: 1,
  LOCAL: 10,
  FTP: 11,
  SFTP: 12,
  SMB: 13,
  S3: 20,
} as const;

/** 存储器对应的 Java 配置类名，写库时保持与 Java Jackson 多态字段兼容 */
export const FILE_CONFIG_CLASS: Record<number, string> = {
  1: 'cn.iocoder.yudao.module.infra.framework.file.core.client.db.DBFileClientConfig',
  10: 'cn.iocoder.yudao.module.infra.framework.file.core.client.local.LocalFileClientConfig',
  11: 'cn.iocoder.yudao.module.infra.framework.file.core.client.ftp.FtpFileClientConfig',
  12: 'cn.iocoder.yudao.module.infra.framework.file.core.client.sftp.SftpFileClientConfig',
  20: 'cn.iocoder.yudao.module.infra.framework.file.core.client.s3.S3FileClientConfig',
};

/** Java 允许上传的文件类型集合 */
const ALLOWED_CONTENT_TYPES = new Set([
  'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg',
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'txt', 'csv', 'md', 'json', 'xml', 'html', 'htm', 'css', 'js', 'ts',
  'zip', 'rar', '7z', 'gz', 'tar',
  'mp3', 'mp4', 'avi', 'mov', 'wav', 'flv',
  'bin', 'octet-stream',
]);

/** 常见扩展名到 MIME 类型映射 */
const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  bmp: 'image/bmp',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  md: 'text/markdown',
  json: 'application/json',
  xml: 'application/xml',
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'application/javascript',
  ts: 'application/typescript',
  zip: 'application/zip',
  rar: 'application/x-rar-compressed',
  '7z': 'application/x-7z-compressed',
  gz: 'application/gzip',
  tar: 'application/x-tar',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  avi: 'video/x-msvideo',
  mov: 'video/quicktime',
  wav: 'audio/wav',
  flv: 'video/x-flv',
  bin: 'application/octet-stream',
};

/** MIME 类型到扩展名映射 */
const MIME_EXTENSION_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/json': 'json',
  'application/xml': 'xml',
  'text/html': 'html',
  'application/zip': 'zip',
  'application/x-rar-compressed': 'rar',
  'application/x-7z-compressed': '7z',
  'application/gzip': 'gz',
  'application/x-tar': 'tar',
  'audio/mpeg': 'mp3',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-msvideo': 'avi',
  'audio/wav': 'wav',
  'video/x-flv': 'flv',
};

/** 校验文件路径合法性：不允许绝对路径、盘符、反斜杠、. 或 .. 片段 */
export function validateFilePath(filePath: string | null | undefined): void {
  if (!filePath || !filePath.trim()) {
    throw exception0(
      GlobalErrorCodeConstants.BAD_REQUEST.code,
      '文件路径不能为空',
    );
  }
  const normalized = filePath.replace(/\/+$/, '');
  if (
    normalized.startsWith('/') ||
    normalized.startsWith('\\') ||
    normalized.includes('\\') ||
    normalized.includes('\0') ||
    /^[a-zA-Z]:/.test(normalized)
  ) {
    throw exception(InfraErrorCodeConstants.FILE_PATH_INVALID);
  }
  const segments = normalized.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
    throw exception(InfraErrorCodeConstants.FILE_PATH_INVALID);
  }
}

/** 校验文件名合法性，空文件名允许（上传时使用内容哈希生成） */
export function validateFileName(fileName: string | null | undefined): void {
  if (!fileName) {
    return;
  }
  if (
    fileName.includes('/') ||
    fileName.includes('\\') ||
    fileName.includes('\0') ||
    fileName === '.' ||
    fileName === '..'
  ) {
    throw exception(InfraErrorCodeConstants.FILE_PATH_INVALID);
  }
}

/** 解析文件扩展名（不含点），无扩展名返回空串 */
export function getFileExtension(fileName: string): string {
  const ext = path.extname(fileName).replace(/^\./, '').toLowerCase();
  return ext;
}

/** 校验文件类型是否在允许列表内 */
export function validateFileContentType(contentType: string): void {
  const subtype = (contentType.split('/')[1] ?? '').toLowerCase();
  if (!ALLOWED_CONTENT_TYPES.has(subtype)) {
    throw exception0(
      InfraErrorCodeConstants.FILE_TYPE_NOT_ALLOWED.code,
      `不允许的文件类型，内容为 ${contentType}`,
    );
  }
}

/**
 * 根据扩展名与文件内容识别 MIME 类型。
 * Java 使用 Tika 检测，这里针对常见文件类型做魔数识别 + 扩展名兜底。
 */
export function detectContentType(
  fileName: string,
  content: Buffer,
  fallbackMimeType?: string,
): string {
  const magicType = detectByMagic(content);
  const ext = getFileExtension(fileName);
  const extType = ext ? EXTENSION_MIME_MAP[ext] : undefined;
  if (magicType) {
    return magicType;
  }
  if (extType) {
    return extType;
  }
  if (fallbackMimeType && fallbackMimeType !== 'application/octet-stream') {
    return fallbackMimeType;
  }
  return 'application/octet-stream';
}

function detectByMagic(content: Buffer): string | null {
  if (content.length >= 8 && content.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (content.length >= 3 && content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff) {
    return 'image/jpeg';
  }
  if (content.length >= 6) {
    const head = content.subarray(0, 6).toString('ascii');
    if (head === 'GIF87a' || head === 'GIF89a') {
      return 'image/gif';
    }
  }
  if (
    content.length >= 12 &&
    content.subarray(0, 4).toString('ascii') === 'RIFF' &&
    content.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  if (content.length >= 2 && content[0] === 0x42 && content[1] === 0x4d) {
    return 'image/bmp';
  }
  if (content.length >= 4 && content.subarray(0, 4).toString('ascii') === '%PDF') {
    return 'application/pdf';
  }
  if (content.length >= 4 && content[0] === 0x50 && content[1] === 0x4b && (content[2] === 0x03 || content[2] === 0x05 || content[2] === 0x07)) {
    return 'application/zip';
  }
  if (content.length >= 2 && content[0] === 0x1f && content[1] === 0x8b) {
    return 'application/gzip';
  }
  return null;
}

/** 校验扩展名与检测出的类型是否一致，对应 Java FileServiceImpl.validateFileType */
export function validateFileExtensionMatchesType(
  fileName: string,
  contentType: string,
): void {
  const ext = getFileExtension(fileName);
  if (!ext) {
    return;
  }
  const extType = EXTENSION_MIME_MAP[ext];
  if (!extType) {
    return;
  }
  const isImage = extType.startsWith('image/');
  const isAllowedBinary = ['bin', 'exe', 'dll'].includes(ext);
  if ((isImage || isAllowedBinary) && extType !== contentType) {
    throw exception0(
      InfraErrorCodeConstants.FILE_TYPE_NOT_ALLOWED.code,
      `文件({${fileName}}) 类型不匹配，期望 ${extType}，实际 ${contentType}`,
    );
  }
}

/** 生成文件存储路径：可选目录 + yyyyMMdd + 文件名 */
export function buildFilePath(directory: string | undefined, fileName: string): string {
  const now = new Date();
  const date = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const normalizedDirectory = (directory ?? '').trim().replace(/^\/+|\/+$/g, '');
  if (normalizedDirectory) {
    validateFilePath(normalizedDirectory);
    return `${normalizedDirectory}/${date}/${fileName}`;
  }
  return `${date}/${fileName}`;
}

/** 文件内容哈希，用于空文件名时生成名称 */
export function hashContent(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

/** 按 MIME 类型补充扩展名 */
export function appendExtensionIfAbsent(fileName: string, contentType: string): string {
  if (getFileExtension(fileName)) {
    return fileName;
  }
  const ext = MIME_EXTENSION_MAP[contentType];
  return ext ? `${fileName}.${ext}` : fileName;
}

/** 校验访问域名；storage=20 且域名为空时允许（对齐 Java S3 配置） */
export function validateDomain(domain: unknown, required: boolean): string {
  const value = typeof domain === 'string' ? domain.trim() : '';
  if (!value) {
    if (required) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, 'domain 不能为空');
    }
    return '';
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('protocol');
    }
  } catch {
    throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, 'domain 必须是 URL 格式');
  }
  return value.replace(/\/+$/, '');
}

/** 校验存储配置并返回规范化后的对象（包含 Java @class 多态字段） */
export function validateAndNormalizeFileConfig(
  storage: number,
  config: Record<string, unknown>,
): Record<string, unknown> {
  const className = FILE_CONFIG_CLASS[storage];
  if (!className) {
    throw exception0(
      GlobalErrorCodeConstants.BAD_REQUEST.code,
      `不支持的存储器类型(${storage})`,
    );
  }
  const normalized: Record<string, unknown> = { '@class': className };
  const requireText = (key: string, label: string): string => {
    const value = config[key];
    if (typeof value !== 'string' || !value.trim()) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, `${label}不能为空`);
    }
    return value.trim();
  };

  if (storage === FILE_STORAGE.DB) {
    normalized.domain = validateDomain(config.domain, true);
    return normalized;
  }
  if (storage === FILE_STORAGE.LOCAL) {
    normalized.domain = validateDomain(config.domain, true);
    normalized.basePath = requireText('basePath', '基础路径');
    return normalized;
  }
  if (storage === FILE_STORAGE.FTP || storage === FILE_STORAGE.SFTP) {
    normalized.domain = validateDomain(config.domain, true);
    normalized.basePath = requireText('basePath', '基础路径');
    normalized.host = requireText('host', '主机地址');
    const port = Number(config.port);
    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
      throw exception0(GlobalErrorCodeConstants.BAD_REQUEST.code, '端口不正确');
    }
    normalized.port = port;
    normalized.username = requireText('username', '用户名');
    normalized.password = typeof config.password === 'string' ? config.password : '';
    if (storage === FILE_STORAGE.FTP) {
      normalized.mode = typeof config.mode === 'string' && config.mode ? config.mode : 'Passive';
    }
    return normalized;
  }
  // S3：domain 非必填，但若 endpoint 为七牛则必须配置 domain
  const endpoint = requireText('endpoint', '端点');
  normalized.endpoint = endpoint;
  normalized.domain = validateDomain(config.domain, endpoint.includes('qiniucs.com'));
  normalized.bucket = requireText('bucket', '存储桶');
  normalized.accessKey = requireText('accessKey', '访问密钥');
  normalized.accessSecret = requireText('accessSecret', '密钥');
  if (typeof config.region === 'string' && config.region.trim()) {
    normalized.region = config.region.trim();
  }
  normalized.enablePathStyleAccess = Boolean(config.enablePathStyleAccess);
  normalized.enablePublicAccess = Boolean(config.enablePublicAccess);
  return normalized;
}
