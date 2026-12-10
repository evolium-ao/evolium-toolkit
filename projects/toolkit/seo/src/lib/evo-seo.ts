import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, Injectable, PLATFORM_ID, REQUEST, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { EVO_SEO_CONFIG, EvoSeoConfig, EvoSeoPage, SEO_SITE_URL_AUTO } from './seo.model';
import { EvoSeoRouteContext, EvoSeoTags, resolveSeo, serializeJsonLd } from './seo-resolve';

const ID_JSON_LD = 'evo-seo-jsonld';

/**
 * Escreve o SEO da página actual no `<head>`.
 *
 * Chamado a cada navegação pela `EvoSeoTitleStrategy` (registada por
 * `provideEvoSeo()`). Uma página cujo SEO depende de dados carregados depois
 * (um artigo, um produto) chama `set()` quando os tiver.
 *
 * SSR-safe: só usa `Meta`, `Title` e `DOCUMENT`. O canónico e o JSON-LD são
 * procurados antes de criados, para a hidratação não os duplicar.
 */
@Injectable({ providedIn: 'root' })
export class EvoSeo {
  private readonly config = comOrigem(inject(EVO_SEO_CONFIG));
  private readonly meta = inject(Meta);
  private readonly titulo = inject(Title);
  private readonly documento = inject(DOCUMENT);

  private url = '/';
  private contexto: EvoSeoRouteContext = {};
  private ultimas: EvoSeoTags | null = null;
  /**
   * `set()` feitos durante uma navegação (depois dos guards e resolvers, antes
   * de `applyRoute()`), ou `null` fora de uma. É o que deixa uma página chamar
   * `set()` no construtor: o componente é criado antes de a navegação terminar.
   */
  private pendente: EvoSeoPage | null = null;

  /** As tags escritas pela última vez (útil em testes e diagnóstico). */
  get current(): EvoSeoTags | null {
    return this.ultimas;
  }

  /**
   * Aplica o SEO de uma navegação. Apaga os `set()` da página anterior; mantém
   * os feitos pela página nova durante a navegação (ex.: no construtor).
   */
  applyRoute(url: string, routeTitle?: string, routeData?: EvoSeoPage): void {
    this.url = url;
    this.contexto = { routeTitle, routeData, override: this.pendente ?? undefined };
    this.pendente = null;
    this.escrever();
  }

  /** Sobrepõe o SEO da página actual, até à próxima navegação. */
  set(pagina: EvoSeoPage): void {
    if (this.pendente) {
      // A meio de uma navegação o URL ainda é o da página anterior: guarda-se
      // e escreve-se no `applyRoute()`.
      this.pendente = { ...this.pendente, ...pagina };
      return;
    }
    this.contexto = { ...this.contexto, override: { ...this.contexto.override, ...pagina } };
    this.escrever();
  }

  /**
   * Chamado pelo `provideEvoSeo()` no `ResolveEnd` do router: daqui em diante,
   * os `set()` pertencem à página que vai abrir. Não é para uso directo.
   */
  beginNavigation(): void {
    this.pendente = {};
  }

  /** Chamado pelo `provideEvoSeo()` quando a navegação é cancelada ou falha. */
  cancelNavigation(): void {
    this.pendente = null;
  }

  private escrever(): void {
    const tags = resolveSeo(this.config, this.url, this.contexto);
    this.ultimas = tags;

    this.titulo.setTitle(tags.title);
    this.porNome('description', tags.description);
    this.porNome('keywords', tags.keywords);
    this.porNome('robots', tags.robots);

    this.porPropriedade('og:title', tags.title);
    this.porPropriedade('og:description', tags.description);
    this.porPropriedade('og:type', tags.type);
    this.porPropriedade('og:url', tags.url);
    this.porPropriedade('og:site_name', tags.siteName);
    this.porPropriedade('og:locale', tags.locale);
    this.porPropriedade('og:image', tags.image);
    this.porPropriedade('og:image:alt', tags.imageAlt);

    this.porNome('twitter:card', tags.image ? 'summary_large_image' : 'summary');
    this.porNome('twitter:title', tags.title);
    this.porNome('twitter:description', tags.description);
    this.porNome('twitter:image', tags.image);
    this.porNome('twitter:site', tags.twitter);

    this.canonico(tags.canonical);
    this.jsonLd(tags);
  }

  private porNome(nome: string, valor: string | undefined): void {
    this.tag('name', nome, valor);
  }

  private porPropriedade(nome: string, valor: string | undefined): void {
    this.tag('property', nome, valor);
  }

  private tag(atributo: 'name' | 'property', nome: string, valor: string | undefined): void {
    const seletor = `${atributo}="${nome}"`;
    if (valor) this.meta.updateTag({ [atributo]: nome, content: valor }, seletor);
    else this.meta.removeTag(seletor);
  }

  private canonico(href: string | undefined): void {
    const head = this.documento.head;
    let link = head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!href) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.documento.createElement('link');
      link.setAttribute('rel', 'canonical');
      head.appendChild(link);
    }
    link.setAttribute('href', href);
  }

  private jsonLd(tags: EvoSeoTags): void {
    const head = this.documento.head;
    let script = head.querySelector<HTMLScriptElement>(`script#${ID_JSON_LD}`);
    if (!tags.jsonLd.length) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.documento.createElement('script');
      script.id = ID_JSON_LD;
      script.type = 'application/ld+json';
      head.appendChild(script);
    }
    script.textContent = serializeJsonLd(tags.jsonLd);
  }
}

/**
 * Com `site.url: "auto"`, troca-o pela origem de onde a página foi pedida.
 *
 * No servidor vem do `REQUEST`: o `@angular/ssr` já aplicou os cabeçalhos
 * `X-Forwarded-Proto`/`X-Forwarded-Host` em que confia e validou o host contra
 * `allowedHosts` — ler os cabeçalhos aqui à mão saltaria essa validação. No
 * browser vem do `location`. No servidor sem pedido (prerender, `CommonEngine`)
 * vem da variável de ambiente `SITE_URL`; sem ela fica vazio e os URLs saem
 * relativos: melhor do que um domínio errado.
 */
function comOrigem(config: EvoSeoConfig): EvoSeoConfig {
  if (config.site.url !== SEO_SITE_URL_AUTO) return config;
  return { ...config, site: { ...config.site, url: origemDoPedido() } };
}

function origemDoPedido(): string {
  const pedido = inject(REQUEST, { optional: true });
  if (pedido) {
    try {
      return new URL(pedido.url).origin;
    } catch {
      return '';
    }
  }
  if (isPlatformBrowser(inject(PLATFORM_ID))) return inject(DOCUMENT).location.origin;
  // `globalThis.process` e não `process`: este código também vai para o browser.
  const ambiente = (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env;
  return ambiente?.['SITE_URL']?.trim().replace(/\/+$/, '') ?? '';
}
