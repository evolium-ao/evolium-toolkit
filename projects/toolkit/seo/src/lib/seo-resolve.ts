import { EvoJsonLd, EvoSeoConfig, EvoSeoPage } from './seo.model';

/** O que vai para o `<head>` de uma página, já resolvido. Sem DOM: testável em Node. */
export interface EvoSeoTags {
  readonly title: string;
  readonly description?: string;
  readonly keywords?: string;
  /** `index,follow` ou `noindex,nofollow`. */
  readonly robots: string;
  /** Só em páginas indexáveis. */
  readonly canonical?: string;
  readonly url: string;
  readonly image?: string;
  readonly imageAlt?: string;
  readonly type: string;
  readonly siteName: string;
  readonly locale?: string;
  readonly twitter?: string;
  /** Vazio em páginas não indexáveis. */
  readonly jsonLd: readonly EvoJsonLd[];
}

/** Contexto de uma navegação: o que o router sabe da página. */
export interface EvoSeoRouteContext {
  /** Título da rota (`title` do `Route`), se houver. */
  readonly routeTitle?: string;
  /** `data.seo` da rota (fundido do pai para o filho). */
  readonly routeData?: EvoSeoPage;
  /** Sobreposição por `EvoSeo.set()`, a mais forte. */
  readonly override?: EvoSeoPage;
}

/**
 * Normaliza um URL do router para chave de `pages`: sem query nem fragmento,
 * com barra inicial e sem barra final (excepto a raiz).
 */
export function normalizeSeoPath(url: string): string {
  const semExtra = url.split(/[?#]/)[0] ?? '';
  const comBarra = semExtra.startsWith('/') ? semExtra : `/${semExtra}`;
  return comBarra.length > 1 ? comBarra.replace(/\/+$/, '') || '/' : comBarra;
}

/**
 * Procura a entrada de `pages` para um caminho. Uma chave exacta vence a um
 * padrão com `:param`; entre padrões, vence o primeiro declarado.
 */
export function findSeoPage(pages: EvoSeoConfig['pages'], path: string): EvoSeoPage | undefined {
  if (!pages) return undefined;
  const alvo = normalizeSeoPath(path);
  const exacta = Object.prototype.hasOwnProperty.call(pages, alvo) ? pages[alvo] : undefined;
  if (exacta) return exacta;

  const segmentos = alvo.split('/');
  for (const [chave, pagina] of Object.entries(pages)) {
    if (!chave.includes(':')) continue;
    const padrao = normalizeSeoPath(chave).split('/');
    if (padrao.length !== segmentos.length) continue;
    if (padrao.every((p, i) => p.startsWith(':') || p === segmentos[i])) return pagina;
  }
  return undefined;
}

/** `true` se o caminho cai num dos prefixos de `exclude`. */
export function isSeoExcluded(exclude: EvoSeoConfig['exclude'], path: string): boolean {
  const alvo = normalizeSeoPath(path);
  return (exclude ?? []).some((prefixo) => {
    const p = normalizeSeoPath(prefixo);
    return p === '/' ? true : alvo === p || alvo.startsWith(`${p}/`);
  });
}

/** Torna absoluto um URL relativo ao site. Deixa intactos os absolutos. */
export function absoluteSeoUrl(siteUrl: string, url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const base = siteUrl.replace(/\/+$/, '');
  return `${base}/${url.replace(/^\/+/, '')}`;
}

/**
 * Resolve as tags de uma página. Precedência (do mais fraco para o mais forte):
 * `site` → `pages[caminho]` → `data.seo` da rota → `EvoSeo.set()`.
 */
export function resolveSeo(
  config: EvoSeoConfig,
  url: string,
  contexto: EvoSeoRouteContext = {},
): EvoSeoTags {
  const { site } = config;
  const caminho = normalizeSeoPath(url);
  const pagina: EvoSeoPage = {
    ...findSeoPage(config.pages, caminho),
    ...contexto.routeData,
    ...contexto.override,
  };

  const indexavel = config.indexable && !pagina.noindex && !isSeoExcluded(config.exclude, caminho);
  const enderecoPagina = absoluteSeoUrl(site.url, caminho);

  // `||` e não `??`: um texto vazio (como o que o `ng add` deixa por preencher)
  // conta como ausente, para valer o do site em vez de apagar a tag.
  const tituloPagina = pagina.title || contexto.routeTitle;
  const title =
    !tituloPagina || tituloPagina === site.name
      ? site.name
      : site.titleTemplate
        ? site.titleTemplate.replace('%s', tituloPagina)
        : tituloPagina;

  const imagem = pagina.image || site.image;
  const extra = pagina.jsonLd ? ([] as EvoJsonLd[]).concat(pagina.jsonLd as EvoJsonLd[]) : [];

  return {
    title,
    description: pagina.description || site.description || undefined,
    keywords: pagina.keywords?.length ? pagina.keywords.join(', ') : undefined,
    robots: indexavel ? 'index,follow' : 'noindex,nofollow',
    canonical: indexavel ? enderecoPagina : undefined,
    url: enderecoPagina,
    image: imagem ? absoluteSeoUrl(site.url, imagem) : undefined,
    imageAlt: imagem ? pagina.imageAlt || title : undefined,
    type: pagina.type ?? 'website',
    siteName: site.name,
    locale: site.locale,
    twitter: site.twitter,
    jsonLd: indexavel ? [...jsonLdDoSite(config), ...extra] : [],
  };
}

/** `WebSite` + `Organization`: o que dá nome e logótipo ao site no Google. */
function jsonLdDoSite(config: EvoSeoConfig): EvoJsonLd[] {
  const { site } = config;
  const url = absoluteSeoUrl(site.url, '/');
  return [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: site.name,
      url,
      ...(site.logo ? { logo: absoluteSeoUrl(site.url, site.logo) } : {}),
    },
  ];
}

/**
 * Serializa JSON-LD para dentro de um `<script>`. Escapa `<` para que um
 * texto com `</script>` não feche a tag (XSS).
 */
export function serializeJsonLd(dados: readonly EvoJsonLd[]): string {
  const valor = dados.length === 1 ? dados[0] : dados;
  return JSON.stringify(valor).replace(/</g, '\\u003c');
}
