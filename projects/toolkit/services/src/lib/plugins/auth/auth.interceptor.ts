import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { EvoAuth } from './auth.plugin';
import { EVO_AUTH_BEARER_POLICY } from './bearer-policy';

/**
 * Acrescenta o Bearer e renova a sessão uma vez em caso de 401.
 *
 * Registado como `sharedInterceptors`, pelo que corre em pedidos de **todos**
 * os plugins — é isso que torna a autenticação central útil. Os endpoints
 * marcados `anonymous`, incluindo o próprio refresh, não passam por aqui, o que
 * é o que impede o ciclo infinito de renovação.
 *
 * Só actua em pedidos para origens de confiança (ver `trustedOrigins` no
 * `authPlugin`): um pedido para outra origem segue intocado — sem token e sem
 * renovação —, para o token nunca sair para um terceiro.
 */
export const authBearerInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(EvoAuth, { optional: true });
  if (!auth) return next(req);

  // Sem política fornecida (interceptor usado fora do authPlugin): falha fechado.
  const podeLevarToken = inject(EVO_AUTH_BEARER_POLICY, { optional: true }) ?? (() => false);
  if (!podeLevarToken(req.url)) return next(req);

  const token = auth.accessToken();
  const pedido = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(pedido).pipe(
    catchError((erro: unknown) => {
      if (!(erro instanceof HttpErrorResponse) || erro.status !== 401) {
        return throwError(() => erro);
      }

      // O pedido saiu com um token que entretanto já foi renovado por outro
      // pedido: basta repetir com o novo, sem nova renovação.
      const actual = auth.accessToken();
      if (actual && actual !== token) {
        return next(req.clone({ setHeaders: { Authorization: `Bearer ${actual}` } }));
      }

      // `refreshToken()` é single-flight: vários 401 em simultâneo partilham
      // a mesma renovação em vez de dispararem uma cada.
      return from(auth.refreshToken()).pipe(
        switchMap((utilizador) => {
          const novo = auth.accessToken();
          // Renovação falhada: propaga o 401 original, que é mais informativo
          // do que um erro sobre a renovação.
          if (!utilizador || !novo) return throwError(() => erro);

          return next(req.clone({ setHeaders: { Authorization: `Bearer ${novo}` } }));
        }),
      );
    }),
  );
};
