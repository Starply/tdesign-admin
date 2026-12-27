import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** 分页参数，与芋道 PageParam 对齐 */
export class PageParam {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码必须为整数' })
  @Min(1, { message: '页码最小值为 1' })
  pageNo: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页条数必须为整数' })
  @Min(1, { message: '每页条数最小值为 1' })
  @Max(200, { message: '每页条数最大值为 200' })
  pageSize: number = 10;

  /** 计算跳过的条数，供 ORM 分页使用 */
  get offset(): number {
    return (this.pageNo - 1) * this.pageSize;
  }
}
