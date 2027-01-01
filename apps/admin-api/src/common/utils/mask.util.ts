/** 需要脱敏的键名：密码、密钥、令牌等 */
const SENSITIVE_KEY_PATTERN = /password|secret|token/i;

/** 递归脱敏对象中的密码、密钥、令牌等字段，用于日志落库 */
export function maskSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => maskSensitive(item, depth + 1));
  }
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEY_PATTERN.test(key) ? '******' : maskSensitive(item, depth + 1);
  }
  return result;
}

/** 脱敏后序列化为 JSON，并按字段长度截断，避免超出数据库列长度 */
export function stringifySensitive(value: unknown, maxLength: number): string {
  const text = JSON.stringify(maskSensitive(value) ?? null);
  return text.length > maxLength ? text.slice(0, maxLength) : text;
}
