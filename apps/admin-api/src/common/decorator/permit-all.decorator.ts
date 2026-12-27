import { SetMetadata } from '@nestjs/common';

export const PERMIT_ALL_KEY = 'auth:permit-all';

/** 标记接口免登录，等价于芋道 @PermitAll */
export const PermitAll = (): MethodDecorator & ClassDecorator => SetMetadata(PERMIT_ALL_KEY, true);
