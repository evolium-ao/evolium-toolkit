import { Component, DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { EvoSeo } from './evo-seo';
import { provideEvoSeo } from './provide-evo-seo';
import { EvoSeoConfig } from './seo.model';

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

function preparar(config: EvoSeoConfig = CONFIG) {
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
      ]),
      provideEvoSeo(config),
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
});
