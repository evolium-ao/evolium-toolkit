import {
  Component,
  DOCUMENT,
  PLATFORM_ID,
  Provider,
  REQUEST,
  RESPONSE_INIT,
  inject,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { ResolveFn, Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EvoSeo } from './evo-seo';
import { injectEvoNotFound } from './not-found';
import { provideEvoSeo } from './provide-evo-seo';
import { EvoSeoConfig, EvoSeoPage } from './seo.model';

@Component({ template: '' })
class Vazia {}

const CONFIG: EvoSeoConfig = {
  indexable: true,
  site: {
    url: 'https://exemplo.ao',
    name: 'Exemplo',
    image: '/og.png',
    titleTemplate: '%s | Exemplo',
  },
  pages: { '/precos': { title: 'Preços', description: 'Os preços da Exemplo.' } },
  exclude: ['/painel'],
};

/** Página que define o SEO no construtor (o caso que o `applyRoute()` apagava). */
@Component({ template: '' })
class ComSetNoConstrutor {
  constructor() {
    inject(EvoSeo).set({ title: 'Do construtor', description: 'Descrição do construtor.' });
  }
}

@Component({ template: '' })
class NaoEncontrada {
  constructor() {
    injectEvoNotFound({ title: 'Página não encontrada' });
  }
}

function preparar(config: EvoSeoConfig = CONFIG, providers: Provider[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'precos', component: Vazia },
        {
          path: 'sobre',
          title: 'Sobre nós',
          component: Vazia,
          data: { seo: { description: 'Da rota.' } },
        },
        { path: 'painel', component: Vazia },
        { path: 'construtor', component: ComSetNoConstrutor },
        {
          path: 'produto/:slug',
          component: Vazia,
          resolve: {
            seo: ((rota) => ({
              title: `Produto ${rota.paramMap.get('slug')}`,
            })) satisfies ResolveFn<EvoSeoPage>,
          },
        },
        { path: '**', component: NaoEncontrada },
      ]),
      provideEvoSeo(config),
      ...providers,
    ],
  });
  return {
    router: TestBed.inject(Router),
    seo: TestBed.inject(EvoSeo),
    doc: TestBed.inject(DOCUMENT),
  };
}

const conteudo = (doc: Document, seletor: string) =>
  doc.head.querySelector(`meta[${seletor}]`)?.getAttribute('content') ?? null;

describe('EvoSeo + provideEvoSeo', () => {
  beforeEach(() => {
    // O <head> do jsdom é partilhado entre testes.
    document.head
      .querySelectorAll('meta, link[rel="canonical"], script#evo-seo-jsonld')
      .forEach((n) => n.remove());
  });

  it('escreve título, descrição, Open Graph e canónico a cada navegação', async () => {
    const { router, doc } = preparar();
    await router.navigateByUrl('/precos');

    expect(doc.title).toBe('Preços | Exemplo');
    expect(conteudo(doc, 'name="description"')).toBe('Os preços da Exemplo.');
    expect(conteudo(doc, 'property="og:title"')).toBe('Preços | Exemplo');
    expect(conteudo(doc, 'property="og:image"')).toBe('https://exemplo.ao/og.png');
    expect(conteudo(doc, 'name="twitter:card"')).toBe('summary_large_image');
    expect(conteudo(doc, 'name="robots"')).toBe('index,follow');
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://exemplo.ao/precos',
    );
  });

  it('usa o title e o data.seo da rota', async () => {
    const { router, doc } = preparar();
    await router.navigateByUrl('/sobre');

    expect(doc.title).toBe('Sobre nós | Exemplo');
    expect(conteudo(doc, 'name="description"')).toBe('Da rota.');
  });

  it('não duplica o canónico nem o JSON-LD entre navegações', async () => {
    const { router, doc } = preparar();
    await router.navigateByUrl('/precos');
    await router.navigateByUrl('/sobre');

    expect(doc.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
    expect(doc.head.querySelectorAll('script#evo-seo-jsonld').length).toBe(1);
    expect(doc.head.querySelectorAll('meta[name="description"]').length).toBe(1);
  });

  it('caminho excluído: noindex e remove canónico e JSON-LD', async () => {
    const { router, doc } = preparar();
    await router.navigateByUrl('/precos');
    await router.navigateByUrl('/painel');

    expect(conteudo(doc, 'name="robots"')).toBe('noindex,nofollow');
    expect(doc.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.head.querySelector('script#evo-seo-jsonld')).toBeNull();
  });

  it('projecto não indexável: noindex em todas as páginas', async () => {
    const { router, doc } = preparar({ ...CONFIG, indexable: false });
    await router.navigateByUrl('/precos');

    expect(conteudo(doc, 'name="robots"')).toBe('noindex,nofollow');
  });

  it('set() sobrepõe a página actual e cai na navegação seguinte', async () => {
    const { router, seo, doc } = preparar();
    await router.navigateByUrl('/precos');
    seo.set({ title: 'Plano Pro', description: 'O plano Pro.' });

    expect(doc.title).toBe('Plano Pro | Exemplo');
    expect(conteudo(doc, 'name="description"')).toBe('O plano Pro.');

    await router.navigateByUrl('/sobre');
    expect(doc.title).toBe('Sobre nós | Exemplo');
  });

  it('set() no construtor da página sobrevive ao fim da navegação', async () => {
    const { doc } = preparar();
    // O harness tem um <router-outlet>: sem ele os componentes n�o s�o criados.
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/precos');
    await harness.navigateByUrl('/construtor');

    expect(doc.title).toBe('Do construtor | Exemplo');
    expect(conteudo(doc, 'name="description"')).toBe('Descrição do construtor.');
    expect(conteudo(doc, 'property="og:url"')).toBe('https://exemplo.ao/construtor');

    await harness.navigateByUrl('/precos');
    expect(doc.title).toBe('Preços | Exemplo');
  });

  it('resolve: { seo } numa rota define o SEO da página', async () => {
    const { router, doc } = preparar();
    await router.navigateByUrl('/produto/cafe');

    expect(doc.title).toBe('Produto cafe | Exemplo');
  });

  it('injectEvoNotFound(): HTTP 404 no SSR e noindex', async () => {
    const resposta: ResponseInit = {};
    const { doc } = preparar(CONFIG, [{ provide: RESPONSE_INIT, useValue: resposta }]);
    await (await RouterTestingHarness.create()).navigateByUrl('/nao-existe');

    expect(resposta.status).toBe(404);
    expect(doc.title).toBe('Página não encontrada | Exemplo');
    expect(conteudo(doc, 'name="robots"')).toBe('noindex,nofollow');
    expect(doc.head.querySelector('link[rel="canonical"]')).toBeNull();
  });

  describe('site.url "auto"', () => {
    const AUTO: EvoSeoConfig = { ...CONFIG, site: { ...CONFIG.site, url: 'auto' } };

    it('no servidor usa a origem do REQUEST (já com X-Forwarded-* aplicados pelo @angular/ssr)', async () => {
      const pedido = new Request('https://x.trycloudflare.com/precos');
      const { router, doc } = preparar(AUTO, [{ provide: REQUEST, useValue: pedido }]);
      await router.navigateByUrl('/precos');

      expect(conteudo(doc, 'property="og:image"')).toBe('https://x.trycloudflare.com/og.png');
      expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
        'https://x.trycloudflare.com/precos',
      );
    });

    it('no browser usa location.origin', async () => {
      const { router, doc } = preparar(AUTO);
      await router.navigateByUrl('/precos');

      expect(conteudo(doc, 'property="og:url"')).toBe(`${doc.location.origin}/precos`);
    });

    it('sem pedido no servidor (prerender): URLs relativos, nunca "auto/…"', async () => {
      const { router, doc } = preparar(AUTO, [{ provide: PLATFORM_ID, useValue: 'server' }]);
      await router.navigateByUrl('/precos');

      expect(conteudo(doc, 'property="og:url"')).toBe('/precos');
      expect(conteudo(doc, 'property="og:image"')).toBe('/og.png');
    });

    it('sem pedido no servidor, com SITE_URL: usa SITE_URL', async () => {
      vi.stubEnv('SITE_URL', 'https://loja.ao/');
      try {
        const { router, doc } = preparar(AUTO, [{ provide: PLATFORM_ID, useValue: 'server' }]);
        await router.navigateByUrl('/precos');
        expect(conteudo(doc, 'property="og:url"')).toBe('https://loja.ao/precos');
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it('um domínio real ignora o host do pedido', async () => {
      const pedido = new Request('https://outro.host/precos');
      const { router, doc } = preparar(CONFIG, [{ provide: REQUEST, useValue: pedido }]);
      await router.navigateByUrl('/precos');

      expect(conteudo(doc, 'property="og:url"')).toBe('https://exemplo.ao/precos');
    });
  });
});
