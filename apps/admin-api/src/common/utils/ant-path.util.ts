/**
 * 简化版 Ant 路径匹配，用于免登录 / 忽略租户 URL 配置。
 * 支持 `*`（单层）与 `**`（任意层）通配符。
 */
export function matchAntPattern(pattern: string, path: string): boolean {
  if (pattern === path) {
    return true;
  }
  const normalizedPath = path.split('?')[0];
  const regexSource = pattern
    .split('**')
    .map((segment) =>
      segment
        .split('*')
        .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
        .join('[^/]*'),
    )
    .join('.*');
  return new RegExp(`^${regexSource}$`).test(normalizedPath);
}

export function matchAnyAntPattern(patterns: readonly string[], path: string): boolean {
  return patterns.some((pattern) => matchAntPattern(pattern, path));
}
