/** 业务逻辑异常，与芋道 ServiceException 对齐 */
export class ServiceException extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = 'ServiceException';
  }
}

/** 服务器异常，与芋道 ServerException 对齐 */
export class ServerException extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = 'ServerException';
  }
}
