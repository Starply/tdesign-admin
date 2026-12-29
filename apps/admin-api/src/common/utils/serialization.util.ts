import { PageResult } from '../pojo/page-result';

/** JavaScript 最大安全整数，超出范围时 Long 需按 Java NumberSerializer 规则序列化为字符串 */
const MAX_SAFE_INTEGER = 9007199254740991n;

/**
 * 将响应数据转换为与芋道 Jackson 配置一致的 JSON 友好格式：
 * - BigInt -> 安全范围内为 number，超出范围为 string（对应 Java NumberSerializer）
 * - Date -> 毫秒时间戳（对应 write-dates-as-timestamps）
 * - Decimal -> number（对应 BigDecimal 序列化为数字）
 */
export function normalizeJsonValue(value: unknown): unknown {
  if (typeof value === 'bigint') {
    if (value > -MAX_SAFE_INTEGER && value < MAX_SAFE_INTEGER) {
      return Number(value);
    }
    return value.toString();
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeJsonValue(item));
  }
  if (value instanceof PageResult) {
    // 保持与 Java PageResult 一致的字段顺序：total 在前、list 在后
    return { total: value.total, list: normalizeJsonValue(value.list) };
  }
  if (Buffer.isBuffer(value)) {
    return value;
  }
  if (isDecimal(value)) {
    return value.toNumber();
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype === Object.prototype || prototype === null) {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = normalizeJsonValue(item);
    }
    return result;
  }
  return value;
}

interface DecimalLike {
  toNumber: () => number;
}

function isDecimal(value: object): value is DecimalLike {
  return (
    typeof (value as DecimalLike).toNumber === 'function' &&
    value.constructor?.name === 'Decimal'
  );
}
