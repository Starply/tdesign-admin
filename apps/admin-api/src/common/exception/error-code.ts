/** 错误码对象，与芋道 ErrorCode 对齐 */
export class ErrorCode {
  constructor(
    public readonly code: number,
    public readonly msg: string,
  ) {}
}
