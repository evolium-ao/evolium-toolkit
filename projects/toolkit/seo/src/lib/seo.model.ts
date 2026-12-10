import { InjectionToken } from '@angular/core';

/** Um objecto JSON-LD (schema.org), escrito tal como vai para a página. */
export type EvoJsonLd = Readonly<Record<string, unknown>>;

/**
 * O SEO de uma página: entrada de `pages` no `seo.config.json`, `data.seo` de
 * uma rota, ou o argumento de `EvoSeo.set()`.
 *
 * Os campos usam tipos largos (`string`, não uniões de literais) para que o
 * `seo.config.json` importado directamente seja aceite pelo TypeScript.
 */
export interface EvoSeoPage {
  /** Título da página, sem o nome do site (o `site.titleTemplate` acrescenta-o). */
  readonly title?: string;
  /** Descrição para os resultados de pesquisa: 120–160 caracteres. */
  readonly description?: string;
  /** Palavras-chave, incluindo variantes de pesquisa. */
  readonly keywords?: readonly string[];
  /** Imagem de partilha (1200×630). Relativa (`/og.png`) ou absoluta. */
  readonly image?: string;
  /** Texto alternativo da imagem de partilha. */
  readonly imageAlt?: string;
  /** `og:type`: `website` (omissão) ou `article`. */
  readonly type?: string;
  /** Esta página não deve ser indexada, mesmo num site indexável. */
  readonly noindex?: boolean;
  /** JSON-LD extra desta página (ex.: `Article`, `BreadcrumbList`). */
  readonly jsonLd?: EvoJsonLd | readonly EvoJsonLd[];
  /**
   * Só para o CLI, numa entrada com `:param`: ficheiro JSON (relativo ao
   * `seo.config.json`) com um array de itens. Cada item dá uma entrada no
   * sitemap, com cada `:nome` trocado por `item.nome` (ou pelo próprio item,
   * se for texto).
   */
  readonly source?: string;
}

/** Valor de `site.url` que usa a origem do pedido (ver `EvoSeoSite.url`). */
export const SEO_SITE_URL_AUTO = 'auto';

/** Dados do site, comuns a todas as páginas. */
export interface EvoSeoSite {
  /**
   * URL público, sem barra no fim: `https://exemplo.ao`. Base do canónico e das
   * imagens. `"auto"` usa a origem do pedido (útil com túneis e staging); o
   * CLI usa então a variável de ambiente `SITE_URL` para o sitemap.
   */
  readonly url: string;
  /** Nome do site (`og:site_name`, JSON-LD). */
  readonly name: string;
  /** Descrição por omissão, para páginas sem a sua. */
  readonly description?: string;
  /** Imagem de partilha por omissão. */
  readonly image?: string;
  /** Logótipo para o JSON-LD `Organization`. */
  readonly logo?: string;
  /** `og:locale`, ex.: `pt_AO`. */
  readonly locale?: string;
  /** Conta do X/Twitter, ex.: `@evolium`. */
  readonly twitter?: string;
  /** Modelo do título, com `%s` no lugar do título da página: `%s | Evolium`. */
  readonly titleTemplate?: string;
}

/**
 * O conteúdo do `seo.config.json`. A mesma estrutura serve a aplicação
 * (`provideEvoSeo(seoConfig)`) e o CLI `evo-seo` (sitemap, robots, verificação).
 */
export interface EvoSeoConfig {
  /**
   * `false` para projectos que não devem aparecer nos motores de busca: todas
   * as páginas levam `noindex,nofollow` e não há sitemap.
   */
  readonly indexable: boolean;
  readonly site: EvoSeoSite;
  /** SEO por caminho. Aceita segmentos dinâmicos: `/artigos/:id`. */
  readonly pages?: Readonly<Record<string, EvoSeoPage>>;
  /** Prefixos de caminho que nunca se indexam (ex.: `/auth`, `/painel`). */
  readonly exclude?: readonly string[];
  /** Só para o CLI: pasta pública onde escrever robots.txt e sitemap.xml. */
  readonly outDir?: string;
  /** Só para o CLI: o index.html onde escrever as tags por omissão. */
  readonly index?: string;
  /** Só para o CLI: o ficheiro de rotas a comparar com `pages`. */
  readonly routes?: string;
}

/** A configuração passada a `provideEvoSeo()`. */
export const EVO_SEO_CONFIG = new InjectionToken<EvoSeoConfig>('EVO_SEO_CONFIG');
