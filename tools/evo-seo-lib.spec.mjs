import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  FIM_INDEX,
  INICIO_INDEX,
  aplicarBlocoIndex,
  blocoIndex,
  caminhosIndexaveis,
  extrairRotas,
  gerarRobots,
  gerarSitemap,
  verificar,
} from '../projects/toolkit/bin/evo-seo-lib.mjs';

const DESCRICAO = 'x'.repeat(130);

/** @returns {import('../projects/toolkit/bin/evo-seo-lib.mjs').Config} */
const config = (extra = {}) => ({
  indexable: true,
  site: { url: 'https://loja.ao', name: 'Loja', description: 'A loja.', image: '/og.png' },
  pages: {
    '/': { title: 'Loja', description: DESCRICAO },
    '/precos': { title: 'Preços', description: DESCRICAO },
    '/artigos/:id': { title: 'Artigo' },
    '/rascunho': { title: 'Rascunho', noindex: true },
  },
  exclude: ['/painel'],
  ...extra,
});

describe('robots.txt', () => {
  it('indexável: permite e aponta o sitemap, sem anunciar os excluídos', () => {
    const robots = gerarRobots(config());
    expect(robots).toContain('Allow: /');
    // Excluídos ficam com noindex; um Disallow impediria o robô de o ler.
    expect(robots).not.toContain('painel');
    expect(robots).not.toContain('Disallow');
    expect(robots).toContain('Sitemap: https://loja.ao/sitemap.xml');
  });

  it('privado: NÃO bloqueia o rastreio (senão o noindex nunca seria lido) e não anuncia sitemap', () => {
    const robots = gerarRobots(config({ indexable: false }));
    expect(robots).not.toMatch(/^Disallow: \/$/m);
    expect(robots).not.toContain('Sitemap:');
  });
});

describe('sitemap.xml', () => {
  it('só caminhos estáticos, não excluídos e sem noindex', () => {
    expect(caminhosIndexaveis(config())).toEqual(['/', '/precos']);
    const xml = gerarSitemap(config());
    expect(xml).toContain('<loc>https://loja.ao/precos</loc>');
    expect(xml).not.toContain('rascunho');
    expect(xml).not.toContain(':id');
  });

  it('privado: sem sitemap', () => {
    expect(gerarSitemap(config({ indexable: false }))).toBeNull();
  });
});

describe('bloco no index.html', () => {
  const html = '<html>\n  <head>\n    <title>X</title>\n  </head>\n</html>\n';

  it('insere antes de </head>, com a indentação do head', () => {
    const novo = aplicarBlocoIndex(html, blocoIndex(config()));
    expect(novo).toContain(
      `    ${INICIO_INDEX}\n    <meta name="robots" content="index,follow" />`,
    );
    expect(novo.indexOf(FIM_INDEX)).toBeLessThan(novo.indexOf('</head>'));
  });

  it('substitui o bloco existente, sem duplicar (idempotente)', () => {
    const primeira = aplicarBlocoIndex(html, blocoIndex(config()));
    const privado = aplicarBlocoIndex(primeira, blocoIndex(config({ indexable: false })));
    expect(privado.split(INICIO_INDEX).length - 1).toBe(1);
    expect(privado).toContain('noindex,nofollow');
    expect(privado).not.toContain('og:site_name');
    expect(aplicarBlocoIndex(privado, blocoIndex(config({ indexable: false })))).toBe(privado);
  });

  it('não reescreve um bloco que só mudou de formatação (Prettier)', () => {
    const primeira = aplicarBlocoIndex(html, blocoIndex(config()));
    const formatado = primeira.replace(
      '<meta name="robots" content="index,follow" />',
      '<meta\n      name="robots"\n      content="index,follow"\n    />',
    );
    expect(aplicarBlocoIndex(formatado, blocoIndex(config()))).toBe(formatado);
  });

  it('respeita CRLF', () => {
    const crlf = html.replace(/\n/g, '\r\n');
    const novo = aplicarBlocoIndex(crlf, blocoIndex(config()));
    expect(novo.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('escapa aspas nos valores', () => {
    const bloco = blocoIndex(config({ site: { url: 'https://loja.ao', name: 'A "Loja"' } }));
    expect(bloco.join('')).toContain('content="A &quot;Loja&quot;"');
  });
});

describe('verificar', () => {
  it('em silêncio quando está tudo bem', () => {
    expect(verificar(config(), ['/', '/precos', '/artigos/:id'])).toEqual([]);
  });

  it('aponta descrições em falta ou fora de 120–160 e títulos repetidos', () => {
    const problemas = verificar(
      config({
        pages: {
          '/': { title: 'Loja', description: 'curta' },
          '/sobre': { title: 'Loja' },
        },
      }),
      null,
    );
    expect(problemas).toContain('/: description com 5 caracteres (ideal 120–160)');
    expect(problemas).toContain('/sobre: falta description');
    expect(problemas).toContain('/sobre: title igual ao de /');
  });

  it('aponta rotas da app sem entrada em pages, ignorando as excluídas', () => {
    const problemas = verificar(config(), [
      '/',
      '/precos',
      '/contactos',
      '/painel/x',
      '/artigos/:id',
    ]);
    expect(problemas).toEqual(['/contactos: rota sem entrada em pages']);
  });

  it('avisa enquanto o site.url for o exemplo do ng add', () => {
    const problemas = verificar(
      config({ site: { url: 'https://exemplo.ao', name: 'L', image: '/i' } }),
      null,
    );
    expect(problemas[0]).toMatch(/site\.url ainda é o exemplo/);
  });

  it('projecto privado: não exige SEO de páginas', () => {
    expect(verificar(config({ indexable: false, pages: { '/': {} } }), ['/x'])).toEqual([]);
  });
});

describe('extrairRotas', () => {
  it('segue children, ignora **, redirects, spreads e loadChildren', () => {
    const fonte = `
      import { Routes } from '@angular/router';
      export const routes: Routes = [
        { path: '', loadComponent: () => import('./a') },
        ...evoAuthRoutes(),
        { path: 'antigo', redirectTo: 'precos' },
        { path: 'precos', component: Precos },
        { path: 'painel', loadComponent: () => import('./s'), children: [
          { path: '', loadComponent: () => import('./p') },
          { path: 'facturas/:id', component: F },
        ] },
        { path: 'admin', loadChildren: () => import('./admin') },
        { path: '**', component: NotFound },
      ];`;
    expect(extrairRotas(fonte, ts)).toEqual(['/', '/painel', '/painel/facturas/:id', '/precos']);
  });
});
