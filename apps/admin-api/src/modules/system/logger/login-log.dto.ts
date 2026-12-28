import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 查询参数中的布尔值解析，兼容 true / false 字符串与数字 */
function parseQueryBoolean({ value }: { value: unknown }): boolean | undefined {
  if (value === true || value === 'true' || value === 1 || value === '1') {
    return true;
  }
  if (value === false || value === 'false' || value === 0 || value === '0') {
    return false;
  }
  return undefined;
}

/** 登录日志分页查询，对应芋道 LoginLogPageReqVO */
export class LoginLogPageReqDto extends PageParam {
  /** 用户 IP，模糊匹配 */
  @IsOptional()
  @IsString()
  userIp?: string;

  /** 用户账号，模糊匹配 */
  @IsOptional()
  @IsString()
  username?: string;

  /** 操作状态：true 成功，false 失败 */
  @IsOptional()
  @Transform(parseQueryBoolean)
  @IsBoolean()
  status?: boolean | string;

  /** 登录时间范围 */
  @IsOptional()
  createTime?: string | string[];
}
