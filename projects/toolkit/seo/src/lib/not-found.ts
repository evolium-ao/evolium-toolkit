import { RESPONSE_INIT, inject } from '@angular/core';
import { EvoSeo } from './evo-seo';
import { EvoSeoPage } from './seo.model';

/**
 * Marca a página actual como "não encontrada": no SSR a resposta sai com
 * HTTP 404, e a página leva `noindex,nofollow` (sem canónico nem JSON-LD).
 * Assim um robô não indexa endereços que não existem.
 *
 * Chamar no construtor (ou num campo) do componente da rota `**`:
 *
 * ```ts
 * export class NaoEncontrada {
 *   constructor() {
 *     injectEvoNotFound({ title: 'Página não encontrada' });
 *   }
 * }
 * ```
 *
 * No browser e no prerender não há resposta HTTP a mudar: só o `noindex`.
 */
export function injectEvoNotFound(pagina: EvoSeoPage = {}): void {
  const resposta = inject(RESPONSE_INIT, { optional: true });
  if (resposta) resposta.status = 404;
  inject(EvoSeo).set({ ...pagina, noindex: true });
}
