/** 分页结果，与芋道 PageResult 对齐 */
export class PageResult<T> {
  constructor(
    public readonly list: T[],
    public readonly total: number,
  ) {}

  static empty<T>(total = 0): PageResult<T> {
    return new PageResult<T>([], total);
  }
}
