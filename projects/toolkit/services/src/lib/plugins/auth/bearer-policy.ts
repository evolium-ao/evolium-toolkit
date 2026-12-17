import { InjectionToken, Signal, isDevMode } from '@angular/core';

/**
 * Decide se um pedido pode levar o `Authorization: Bearer …`.
 *
 * Fornecido pelo `authPlugin()`; lido pelo `authBearerInterceptor`. Não faz
 * parte da API pública: a forma de o configurar é `trustedOrigins` no
 * `withPlugin(authPlugin(), { … })`.
 */
export const EVO_AUTH_BEARER_POLICY = new InjectionToken<(url: string) => boolean>(
  'EVO_AUTH_BEARER_POLICY',
);

/** Origem usada para resolver URLs relativos quando a da aplicação não é conhecida (SSR). */
const ORIGEM_SONDA = 'https://evo-bearer.invalid';

export interface EvoBearerPolicyOptions {
  /** URL base da API (`withBaseUrl()`); se for absoluto, a sua origem é de confiança. */
  readonly baseUrl: Signal<string>;
  /** Origens extra, exactas (`https://api.exemplo.ao`), que podem receber o token. */
  readonly trustedOrigins?: readonly string[];
  /** Origem da própria aplicação no navegador; `null` no servidor. */
  readonly appOrigin?: string | null;
}

/**
 * Constrói a política de envio do Bearer (OWASP A01/A07).
 *
 * O token só segue para:
 * 1. a origem da própria aplicação (inclui todos os URLs relativos);
 * 2. a origem do `withBaseUrl()`, quando este é absoluto;
 * 3. as origens listadas em `trustedOrigins`.
 *
 * Tudo o resto — um endpoint de um plugin que aponte para um serviço de
 * terceiros, um `//outro-site` — sai **sem** token. Falha fechado: um URL que
 * não se consegue interpretar também não leva token.
 */
export function createBearerPolicy(options: EvoBearerPolicyOptions): (url: string) => boolean {
  const appOrigin = options.appOrigin ?? null;
  const referencia = appOrigin ?? ORIGEM_SONDA;

  const confiaveis = new Set<string>();
  for (const origem of options.trustedOrigins ?? []) {
    const normalizada = origemDe(origem);
    if (normalizada) {
      confiaveis.add(normalizada);
    } else if (isDevMode()) {
      console.warn(`[evo] authPlugin: "${origem}" em trustedOrigins não é uma origem válida.`);
    }
  }

  const avisadas = new Set<string>();

  return (url: string): boolean => {
    let origem: string;
    try {
      // Resolver sempre — e não testar só "começa por /" — porque o navegador
      // trata `\\site.ao` e `//site.ao` como absolutos.
      origem = new URL(url, referencia).origin;
    } catch {
      return false;
    }
    if (origem === 'null') return false;

    if (origem === referencia) return true;

    const base = origemDe(options.baseUrl());
    if (base && origem === base) return true;

    if (confiaveis.has(origem)) return true;

    if (isDevMode() && !avisadas.has(origem)) {
      avisadas.add(origem);
      console.warn(
        `[evo] authPlugin: pedido para ${origem} enviado sem Bearer — a origem não é de ` +
          `confiança. Se devia levar o token, acrescenta-a a trustedOrigins.`,
      );
    }
    return false;
  };
}

/** Origem de um URL absoluto, ou `null` se o valor não for um URL absoluto válido. */
function origemDe(valor: string): string | null {
  try {
    const origem = new URL(valor).origin;
    return origem === 'null' ? null : origem;
  } catch {
    return null;
  }
}
