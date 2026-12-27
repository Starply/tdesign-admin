/** 应用配置结构 */
export interface AppConfiguration {
  app: {
    env: string;
    name: string;
    version: string;
    port: number;
    apiPrefix: string;
  };
  database: {
    url: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
    db: number;
  };
  security: {
    tokenHeader: string;
    tokenParameter: string;
    mockEnable: boolean;
    mockSecret: string;
    permitAllUrls: string[];
  };
  tenant: {
    enable: boolean;
    ignoreUrls: string[];
  };
  captcha: {
    enabled: boolean;
  };
  swagger: {
    enabled: boolean;
  };
}

function parsePort(value: string | undefined, fallback: number, name: string): number {
  const port = Number.parseInt(value ?? String(fallback), 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`环境变量 ${name} 配置不正确：${value}`);
  }
  return port;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') {
    return fallback;
  }
  return value === 'true' || value === '1';
}

function parseList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** 读取环境变量并组装配置，对应芋道 application*.yaml 中的关键配置项 */
export default function configuration(): AppConfiguration {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('缺少环境变量 DATABASE_URL，请参考 .env.example 创建 .env 文件');
  }

  return {
    app: {
      env: process.env.NODE_ENV ?? 'development',
      name: process.env.APP_NAME ?? 'yudao-server',
      version: process.env.APP_VERSION ?? '1.0.0',
      port: parsePort(process.env.PORT, 48080, 'PORT'),
      apiPrefix: process.env.API_PREFIX ?? 'admin-api',
    },
    database: {
      url: databaseUrl,
    },
    redis: {
      host: process.env.REDIS_HOST ?? '127.0.0.1',
      port: parsePort(process.env.REDIS_PORT, 6379, 'REDIS_PORT'),
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number.parseInt(process.env.REDIS_DB ?? '0', 10),
    },
    security: {
      tokenHeader: process.env.SECURITY_TOKEN_HEADER ?? 'Authorization',
      tokenParameter: process.env.SECURITY_TOKEN_PARAMETER ?? 'token',
      mockEnable: parseBoolean(process.env.SECURITY_MOCK_ENABLE, false),
      mockSecret: process.env.SECURITY_MOCK_SECRET ?? 'test',
      permitAllUrls: parseList(process.env.SECURITY_PERMIT_ALL_URLS),
    },
    tenant: {
      enable: parseBoolean(process.env.TENANT_ENABLE, true),
      ignoreUrls: parseList(process.env.TENANT_IGNORE_URLS),
    },
    captcha: {
      // 对应 yudao.captcha.enable，本地与 Java 本地环境一致默认关闭滑块验证码
      enabled: parseBoolean(process.env.CAPTCHA_ENABLE, false),
    },
    swagger: {
      enabled: parseBoolean(process.env.SWAGGER_ENABLE, true),
    },
  };
}
