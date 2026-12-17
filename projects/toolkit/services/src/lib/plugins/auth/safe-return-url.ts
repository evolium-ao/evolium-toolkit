/** Origem fictícia usada só para o `URL` resolver caminhos relativos. */
const ORIGEM_SONDA = 'https://evo-return-url.invalid';

/** Mais do que isto não é um caminho de navegação legítimo. */
const COMPRIMENTO_MAXIMO = 2048;

/**
 * Valida um destino de redireccionamento vindo de fora (tipicamente o
 * `?returnUrl=` que o `evoAuthGuard` acrescenta) e devolve-o só se for um
 * caminho **da própria aplicação**. Caso contrário devolve `fallback`.
 *
 * Fecha o *open redirect* (OWASP A01): sem isto, um link
 * `/auth/login?returnUrl=https://site-falso.ao` levaria o utilizador, já
 * autenticado e confiante, para fora da aplicação.
 *
 * Recusa, entre outros:
 * - URLs absolutos (`https://…`, `javascript:…`, `data:…`);
 * - URLs relativos ao protocolo (`//site.ao`), que o navegador trata como absolutos;
 * - barras invertidas (`/\site.ao`), que os navegadores normalizam para `/`;
 * - caracteres de controlo (`/\t/site.ao`), que o parser de URLs remove em silêncio.
 *
 * ```ts
 * const destino = safeReturnUrl(route.snapshot.queryParamMap.get('returnUrl'), '/painel');
 * await router.navigateByUrl(destino);
 * ```
 */
export function safeReturnUrl(valor: unknown, fallback = '/'): string {
  if (typeof valor !== 'string') return fallback;
  if (valor.length === 0 || valor.length > COMPRIMENTO_MAXIMO) return fallback;

  // Tem de ser um caminho absoluto da aplicação, e não relativo ao protocolo.
  if (!valor.startsWith('/') || valor.startsWith('//')) return fallback;

  // Barras invertidas e caracteres de controlo nunca aparecem num caminho
  // legítimo e são exactamente o que os truques de bypass usam.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001F\u007F]/.test(valor)) return fallback;

  // Cinto e suspensórios: depois de o parser normalizar, a origem tem de ser a
  // da sonda — ou seja, o valor não conseguiu sair da aplicação.
  let url: URL;
  try {
    url = new URL(valor, ORIGEM_SONDA);
  } catch {
    return fallback;
  }
  if (url.origin !== ORIGEM_SONDA) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}
