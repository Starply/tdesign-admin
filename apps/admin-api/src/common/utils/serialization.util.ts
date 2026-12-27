import { PageResult } from '../pojo/page-result';

/**
 * 将响应数据转换为与芋道 Jackson 配置一致的 JSON 友好格式：
 * - BigInt -> number（对应 Long 序列化为 JSON 数字）
 * - Date -> 毫秒时间戳（对应 write-dates-as-timestamps）
 * - Decimal -> number（对应 BigDecimal 序列化为数字）
 */
export function normalizeJsonValue(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return Number(value);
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
