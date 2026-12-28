import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { PageParam } from '../../../common/pojo/page-param';

/** 邮箱账号分页查询，对应芋道 MailAccountPageReqVO */
export class MailAccountPageReqDto extends PageParam {
  /** 邮箱，模糊匹配 */
  @IsOptional()
  @IsString()
  mail?: string;

  /** 用户名，模糊匹配 */
  @IsOptional()
  @IsString()
  username?: string;
}

/** 邮箱账号创建/修改请求，对应芋道 MailAccountSaveReqVO */
export class MailAccountSaveReqDto {
  /** 编号 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  /** 邮箱 */
  @IsEmail({}, { message: '必须是 Email 格式' })
  mail: string;

  /** 用户名 */
  @IsNotEmpty({ message: '用户名不能为空' })
  @IsString()
  username: string;

  /** 密码 */
  @IsNotEmpty({ message: '密码不能为空' })
  @IsString()
  password: string;

  /** SMTP 服务器域名 */
  @IsNotEmpty({ message: 'SMTP 主机不能为空' })
  @IsString()
  host: string;

  /** SMTP 服务器端口 */
  @Type(() => Number)
  @IsInt({ message: '端口不能为空' })
  port: number;

  /** 是否开启 SSL */
  @IsBoolean()
  sslEnable: boolean;

  /** 是否开启 STARTTLS */
  @IsBoolean()
  starttlsEnable: boolean;

  /** SMTP 读取超时 */
  @Type(() => Number)
  @IsInt()
  @Min(0, { message: 'SMTP 读取超时不能小于 0' })
  @Max(65535, { message: 'SMTP 读取超时不能大于 65535' })
  timeout: number;
}
