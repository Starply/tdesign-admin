import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PreAuthorize } from '../../../common/decorator/pre-authorize.decorator';
import { RedisService } from '../../../framework/redis/redis.service';

/** Redis 监控信息响应，对应芋道 RedisMonitorRespVO */
interface RedisCommandStat {
  command: string;
  calls: number;
  usec: number;
}

@ApiTags('管理后台 - Redis 监控')
@Controller('infra/redis')
export class RedisController {
  constructor(private readonly redisService: RedisService) {}

  @Get('get-monitor-info')
  @PreAuthorize('infra:redis:get-monitor-info')
  @ApiOperation({ summary: '获得 Redis 监控信息' })
  async getRedisMonitorInfo() {
    const client = this.redisService.client;
    const [infoText, dbSize, commandStatsText] = await Promise.all([
      client.info(),
      client.dbsize(),
      client.info('commandstats'),
    ]);
    return {
      info: this.parseInfo(infoText),
      dbSize,
      commandStats: this.parseCommandStats(commandStatsText),
    };
  }

  /** 解析 Redis INFO 文本为键值对象，与 Java Properties 输出保持一致 */
  private parseInfo(text: string): Record<string, string> {
    const result: Record<string, string> = {};
    for (const line of (text ?? '').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }
      const index = trimmed.indexOf(':');
      if (index <= 0) {
        continue;
      }
      result[trimmed.slice(0, index)] = trimmed.slice(index + 1);
    }
    return result;
  }

  /** 解析 commandstats 文本为命令统计数组 */
  private parseCommandStats(text: string): RedisCommandStat[] {
    const stats: RedisCommandStat[] = [];
    for (const line of (text ?? '').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('cmdstat_')) {
        continue;
      }
      const index = trimmed.indexOf(':');
      if (index <= 0) {
        continue;
      }
      const command = trimmed.slice('cmdstat_'.length, index);
      const value = trimmed.slice(index + 1);
      const calls = /(?:^|,)calls=(\d+)/.exec(value)?.[1];
      const usec = /(?:^|,)usec=(\d+)/.exec(value)?.[1];
      stats.push({
        command,
        calls: calls ? Number(calls) : 0,
        usec: usec ? Number(usec) : 0,
      });
    }
    return stats;
  }
}
