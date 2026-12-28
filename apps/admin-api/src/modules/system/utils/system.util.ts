import { GlobalErrorCodeConstants } from '../../../common/exception/global-error-code.constants';
import { exception0 } from '../../../common/exception/service-exception.util';

/** 将外部传入的编号集合去重并转为 bigint 数组 */
export function toBigIntIds(ids: Array<number | bigint | string> | undefined | null): bigint[] {
  if (!ids) {
    return [];
  }
  const unique = new Set<string>();
  for (const id of ids) {
    if (id === null || id === undefined || id === '') {
      continue;
    }
    unique.add(String(id));
  }
  return [...unique].map((id) => BigInt(id));
}

/** 将 bigint 编号数组转换为接口输出的 number 数组 */
export function toNumberIds(ids: bigint[]): number[] {
  return ids.map((id) => Number(id));
}

/** 解析数据库中的 JSON 编号数组字段（如 post_ids、menu_ids），容忍空串与非法值 */
export function parseJsonBigIntArray(value: string | null | undefined): bigint[] {
  if (!value) {
    return [];
  }
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return toBigIntIds(parsed as Array<number | string>);
  } catch {
    return [];
  }
}

/**
 * 解析 JSON 编号数组用于响应输出：空串或 null 返回 null，
 * 与 Java JacksonTypeHandler 读取空字符串后返回 null 的表现一致。
 */
export function parseJsonNumberArrayOrNull(value: string | null | undefined): number[] | null {
  if (!value || !value.trim().startsWith('[')) {
    return null;
  }
  return toNumberIds(parseJsonBigIntArray(value));
}

/** 序列化编号集合为 JSON 数组字符串存入数据库 */
export function stringifyLongIds(ids: bigint[]): string {
  return JSON.stringify(toNumberIds(ids).sort((a, b) => a - b));
}

/** 解析查询参数中的编号列表，兼容逗号分隔与重复参数，如 ids=1,2,3 */
export function requireIdListParam(value: string | string[] | undefined, name: string): bigint[] {
  if (value === undefined || value === null || value === '') {
    throw exception0(
      GlobalErrorCodeConstants.BAD_REQUEST.code,
      `请求参数不正确:缺少请求参数 '${name}'`,
    );
  }
  const rawList = (Array.isArray(value) ? value : [value])
    .flatMap((item) => item.split(','))
    .map((item) => item.trim())
    .filter(Boolean);
  if (rawList.length === 0) {
    throw exception0(
      GlobalErrorCodeConstants.BAD_REQUEST.code,
      `请求参数不正确:缺少请求参数 '${name}'`,
    );
  }
  return toBigIntIds(rawList);
}

/** 解析必填的单个编号查询参数 */
export function requireIdParam(value: string | undefined, name: string): bigint {
  if (value === undefined || value === null || value === '') {
    throw exception0(
      GlobalErrorCodeConstants.BAD_REQUEST.code,
      `请求参数不正确:缺少请求参数 '${name}'`,
    );
  }
  if (!/^-?\d+$/.test(String(value).trim())) {
    throw exception0(
      GlobalErrorCodeConstants.BAD_REQUEST.code,
      `请求参数类型不匹配:${name}`,
    );
  }
  return BigInt(String(value).trim());
}

/** 解析 createTime 查询参数，兼容 `createTime=2022-07-01 00:00:00&createTime=...` 或逗号分隔 */
export function parseDateTimeRange(value?: string | string[] | null): [Date, Date] | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  const rawList = (Array.isArray(value) ? value : [value])
    .flatMap((item) => item.split(','))
    .map((item) => item.trim())
    .filter(Boolean);
  if (rawList.length === 0) {
    return undefined;
  }
  const parse = (input: string): Date | undefined => {
    const matched =
      /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(input);
    if (!matched) {
      const date = new Date(input);
      return Number.isNaN(date.getTime()) ? undefined : date;
    }
    return new Date(
      Number(matched[1]),
      Number(matched[2]) - 1,
      Number(matched[3]),
      Number(matched[4] ?? 0),
      Number(matched[5] ?? 0),
      Number(matched[6] ?? 0),
    );
  };
  const dates = rawList.map(parse).filter((date): date is Date => date !== undefined);
  if (dates.length === 0) {
    return undefined;
  }
  return [dates[0], dates[1] ?? dates[0]];
}

/**
 * 解析请求体中的时间值，兼容毫秒时间戳（前端默认）、数字字符串与常见日期时间字符串，
 * 对应芋道 TimestampLocalDateTimeDeserializer 的反序列化行为。
 */
export function parseDateTimeValue(value: unknown): Date | undefined {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  const text = String(value).trim();
  if (text === '') {
    return undefined;
  }
  if (/^-?\d+$/.test(text)) {
    const date = new Date(Number(text));
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  const matched =
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(text);
  if (matched) {
    return new Date(
      Number(matched[1]),
      Number(matched[2]) - 1,
      Number(matched[3]),
      Number(matched[4] ?? 0),
      Number(matched[5] ?? 0),
      Number(matched[6] ?? 0),
    );
  }
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** 将逗号分隔的域名列表字符串解析为数组，对应芋道 StringListTypeHandler */
export function parseCommaList(value: string | null | undefined): string[] | null {
  if (value === null || value === undefined) {
    return null;
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 格式化为 yyyy-MM-dd HH:mm:ss，用于 Excel 导出 */
export function formatDateTime(date: Date | null | undefined): string {
  if (!date) {
    return '';
  }
  const pad = (value: number) => String(value).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}
