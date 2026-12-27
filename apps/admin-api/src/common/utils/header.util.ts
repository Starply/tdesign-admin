/**
 * 解析数字编号请求头（例如 tenant-id）。
 * 非法值返回 undefined，避免污染上下文。
 */
export function parseBigIntHeader(value: string | string[] | undefined): bigint | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw.trim())) {
    return undefined;
  }
  try {
    return BigInt(raw.trim());
  } catch {
    return undefined;
  }
}

/** 读取请求头字符串（数组时取第一个） */
export function getHeaderString(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() || undefined;
}
