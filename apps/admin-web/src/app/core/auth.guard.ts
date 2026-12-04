import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { TokenStore } from './token.store';

/** 未登录时跳转登录页，并带上回跳地址；已登录直接放行。 */
export const authGuard: CanActivateFn = (_route, state) => {
  const tokenStore = inject(TokenStore);
  const router = inject(Router);

  if (tokenStore.accessToken()) return true;

  return router.createUrlTree(['/login'], {
    queryParams: { redirect: state.url },
  });
};
