/**
 * Quartz CRON 表达式解析与下次执行时间计算工具。
 * 支持 6 段（秒 分 时 日 月 周）或 7 段（追加年）表达式，兼容 * / ? , - 与常见月份/星期缩写。
 */

interface CronField {
  values: Set<number>;
  /** 是否表示任意值（* 或 ?） */
  any: boolean;
  /** 日字段是否包含 L（当月最后一天） */
  lastDay?: boolean;
}

interface ParsedCron {
  seconds: CronField;
  minutes: CronField;
  hours: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
  year: CronField;
}

const MONTH_NAMES: Record<string, number> = {
  JAN: 1,
  FEB: 2,
  MAR: 3,
  APR: 4,
  MAY: 5,
  JUN: 6,
  JUL: 7,
  AUG: 8,
  SEP: 9,
  OCT: 10,
  NOV: 11,
  DEC: 12,
};

/** Quartz 中 1=SUN，7=SAT */
const DOW_NAMES: Record<string, number> = {
  SUN: 1,
  MON: 2,
  TUE: 3,
  WED: 4,
  THU: 5,
  FRI: 6,
  SAT: 7,
};

function parseValue(
  raw: string,
  min: number,
  max: number,
  names?: Record<string, number>,
): number | null {
  const text = raw.trim().toUpperCase();
  if (text === '') {
    return null;
  }
  if (names && names[text] !== undefined) {
    return names[text];
  }
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= min && value <= max ? value : null;
}

function parseField(
  expr: string,
  min: number,
  max: number,
  options: { names?: Record<string, number>; allowQuestion?: boolean; allowLastDay?: boolean } = {},
): CronField | null {
  const text = expr.trim();
  if (text === '') {
    return null;
  }
  if (text === '?' && !options.allowQuestion) {
    return null;
  }
  if (text === '?' || text === '*') {
    return { values: rangeValues(min, max), any: true };
  }

  const values = new Set<number>();
  let any = false;
  let lastDay = false;
  for (const partRaw of text.split(',')) {
    const part = partRaw.trim();
    if (part === '') {
      return null;
    }
    if (part === '?') {
      if (!options.allowQuestion) {
        return null;
      }
      for (let value = min; value <= max; value += 1) {
        values.add(value);
      }
      any = true;
      continue;
    }
    if (part === '*') {
      for (let value = min; value <= max; value += 1) {
        values.add(value);
      }
      any = true;
      continue;
    }
    if (part.toUpperCase() === 'L' && options.allowLastDay) {
      lastDay = true;
      continue;
    }

    const stepParts = part.split('/');
    if (stepParts.length > 2) {
      return null;
    }
    const base = stepParts[0].trim();
    const step = stepParts[1] !== undefined ? Number(stepParts[1]) : 1;
    if (!Number.isInteger(step) || step <= 0) {
      return null;
    }

    let start: number;
    let end: number;
    if (base === '*') {
      start = min;
      end = max;
    } else if (base.includes('-')) {
      const rangeParts = base.split('-');
      if (rangeParts.length !== 2) {
        return null;
      }
      const parsedStart = parseValue(rangeParts[0], min, max, options.names);
      const parsedEnd = parseValue(rangeParts[1], min, max, options.names);
      if (parsedStart === null || parsedEnd === null || parsedStart > parsedEnd) {
        return null;
      }
      start = parsedStart;
      end = parsedEnd;
    } else {
      const parsed = parseValue(base, min, max, options.names);
      if (parsed === null) {
        return null;
      }
      start = parsed;
      end = stepParts[1] !== undefined ? max : parsed;
    }
    for (let value = start; value <= end; value += step) {
      values.add(value);
    }
  }
  if (values.size === 0 && !lastDay) {
    return null;
  }
  return { values, any, lastDay };
}

function rangeValues(min: number, max: number): Set<number> {
  const values = new Set<number>();
  for (let value = min; value <= max; value += 1) {
    values.add(value);
  }
  return values;
}

/** 解析 CRON 表达式，非法时返回 null */
export function parseCronExpression(expression: string): ParsedCron | null {
  const fields = expression.trim().split(/\s+/);
  if (fields.length < 6 || fields.length > 7) {
    return null;
  }
  const seconds = parseField(fields[0], 0, 59);
  const minutes = parseField(fields[1], 0, 59);
  const hours = parseField(fields[2], 0, 23);
  const dayOfMonth = parseField(fields[3], 1, 31, {
    allowQuestion: true,
    allowLastDay: true,
  });
  const month = parseField(fields[4], 1, 12, { names: MONTH_NAMES });
  const dayOfWeek = parseField(fields[5], 1, 7, {
    names: DOW_NAMES,
    allowQuestion: true,
  });
  const year =
    fields.length === 7
      ? parseField(fields[6], 1970, 2199)
      : { values: rangeValues(1970, 2199), any: true };
  if (!seconds || !minutes || !hours || !dayOfMonth || !month || !dayOfWeek || !year) {
    return null;
  }
  return { seconds, minutes, hours, dayOfMonth, month, dayOfWeek, year };
}

/** 校验 CRON 表达式是否合法 */
export function isValidCronExpression(expression: string): boolean {
  return parseCronExpression(expression) !== null;
}

function matchesDay(
  cron: ParsedCron,
  date: Date,
): boolean {
  const month = date.getMonth() + 1;
  if (!cron.month.values.has(month)) {
    return false;
  }
  const year = date.getFullYear();
  if (!cron.year.values.has(year)) {
    return false;
  }
  const day = date.getDate();
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  const domMatched =
    cron.dayOfMonth.any ||
    cron.dayOfMonth.values.has(day) ||
    (cron.dayOfMonth.lastDay === true && day === lastDayOfMonth);
  // JS getDay：0=周日，Quartz：1=周日
  const quartzDow = date.getDay() + 1;
  const dowMatched = cron.dayOfWeek.any || cron.dayOfWeek.values.has(quartzDow);
  if (cron.dayOfMonth.any && cron.dayOfWeek.any) {
    return true;
  }
  if (cron.dayOfMonth.any) {
    return dowMatched;
  }
  if (cron.dayOfWeek.any) {
    return domMatched;
  }
  return domMatched && dowMatched;
}

/**
 * 计算 CRON 表达式在指定时间之后的执行时间列表。
 * @param expression Quartz CRON 表达式
 * @param count 需要的数量
 * @param from 起始时间，默认当前时间
 */
export function getNextCronTimes(
  expression: string,
  count = 5,
  from: Date = new Date(),
): Date[] {
  const cron = parseCronExpression(expression);
  if (!cron) {
    return [];
  }
  const sortedSeconds = [...cron.seconds.values].sort((a, b) => a - b);
  const sortedMinutes = [...cron.minutes.values].sort((a, b) => a - b);
  const sortedHours = [...cron.hours.values].sort((a, b) => a - b);
  const result: Date[] = [];
  const startTime = from.getTime();
  const maxDays = 366 * 20;
  const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());

  for (let offset = 0; offset < maxDays && result.length < count; offset += 1) {
    const day = new Date(
      cursor.getFullYear(),
      cursor.getMonth(),
      cursor.getDate() + offset,
    );
    if (!matchesDay(cron, day)) {
      continue;
    }
    for (const hour of sortedHours) {
      for (const minute of sortedMinutes) {
        for (const second of sortedSeconds) {
          const candidate = new Date(
            day.getFullYear(),
            day.getMonth(),
            day.getDate(),
            hour,
            minute,
            second,
          );
          if (candidate.getTime() > startTime) {
            result.push(candidate);
            if (result.length >= count) {
              return result;
            }
          }
        }
      }
    }
  }
  return result;
}
