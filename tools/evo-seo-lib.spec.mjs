import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  FIM_INDEX,
  INICIO_INDEX,
  aplicarBlocoIndex,
  blocoIndex,
  caminhosIndexaveis,
  comSiteUrl,
  expandirPadrao,
  extrairRotas,
  gerarRobots,
  gerarSitemap,
  hostPermitido,
  imagensDePartilha,
  problemasImagem,
  servidorDoAngularJson,
  verificar,
  verificarServidor,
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

  it('padrão :param com source: uma entrada por item, codificada', () => {
    const fontes = {
      '/artigos/:id': [{ id: 'cafe' }, { id: 'chá verde' }, { nome: 'sem id' }],
    };
    expect(caminhosIndexaveis(config(), fontes)).toEqual([
      '/',
      '/artigos/cafe',
      '/artigos/ch%C3%A1%20verde',
      '/precos',
    ]);
    expect(gerarSitemap(config(), fontes)).toContain('<loc>https://loja.ao/artigos/cafe</loc>');
  });

  it('expandirPadrao: aceita itens texto e vários parâmetros', () => {
    expect(expandirPadrao('/t/:slug', ['a', 'b'])).toEqual(['/t/a', '/t/b']);
    expect(expandirPadrao('/:cat/:slug', [{ cat: 'x', slug: 'y' }, { cat: 'x' }])).toEqual([
      '/x/y',
    ]);
  });
});

describe('site.url "auto" e SITE_URL', () => {
  const auto = () => config({ site: { url: 'auto', name: 'Loja', image: '/og.png' } });

  it('SITE_URL sobrepõe o seo.config.json', () => {
    const c = comSiteUrl(auto(), 'https://loja.ao/');
    expect(gerarSitemap(c)).toContain('<loc>https://loja.ao/precos</loc>');
    expect(comSiteUrl(config(), undefined)).toEqual(config());
  });

  it('sem SITE_URL: sem sitemap, robots sem Sitemap, index sem URLs absolutos, e um aviso', () => {
    expect(gerarSitemap(auto())).toBeNull();
    expect(gerarRobots(auto())).not.toContain('Sitemap:');
    const bloco = blocoIndex(auto()).join('\n');
    expect(bloco).not.toContain('og:url');
    expect(bloco).not.toContain('og:image');
    expect(bloco).not.toContain('auto');
    expect(verificar(auto(), null)[0]).toMatch(/site\.url é "auto" e não há SITE_URL/);
  });
});

describe('imagens de partilha', () => {
  it('lista site.image e as das páginas indexáveis, sem repetidas', () => {
    const c = config({
      pages: {
        '/': { image: '/og.png' },
        '/a': { image: '/a.webp' },
        '/painel': { image: '/p.png' },
      },
    });
    expect(imagensDePartilha(c)).toEqual([
      { onde: 'site.image', url: '/og.png' },
      { onde: '/a', url: '/a.webp' },
    ]);
  });

  it('formato, existência e tamanho', () => {
    expect(problemasImagem('/x', '/x.webp', undefined)).toEqual([
      '/x: imagem /x.webp em WEBP — o WhatsApp não a mostra (usar JPG ou PNG)',
    ]);
    expect(problemasImagem('/x', '/x.jpg', null)).toEqual(['/x: imagem /x.jpg não existe']);
    expect(problemasImagem('/x', '/x.jpg', 512 * 1024)[0]).toMatch(/512 KB/);
    expect(problemasImagem('/x', '/x.jpg', 100 * 1024)).toEqual([]);
  });
});

describe('servidor (SSR)', () => {
  const angularJson = (opcoes) => ({
    projects: {
      app: { projectType: 'application', root: '', architect: { build: { options: opcoes } } },
    },
  });

  it('lê SSR e allowedHosts do angular.json', () => {
    expect(
      servidorDoAngularJson(
        angularJson({ outputMode: 'server', security: { allowedHosts: ['a.ao'] } }),
        '',
      ),
    ).toEqual({ ssr: true, allowedHosts: ['a.ao'] });
    expect(servidorDoAngularJson(angularJson({}), '')).toEqual({ ssr: false, allowedHosts: [] });
    // Como o @angular/ssr: o NG_ALLOWED_HOSTS junta-se ao angular.json.
    expect(
      servidorDoAngularJson(
        angularJson({ server: 'src/main.server.ts', security: { allowedHosts: ['localhost'] } }),
        '',
        ' loja.ao, *.loja.ao ',
      ).allowedHosts,
    ).toEqual(['localhost', 'loja.ao', '*.loja.ao']);
  });

  it('hostPermitido segue a regra do @angular/ssr', () => {
    expect(hostPermitido('loja.ao', ['loja.ao'])).toBe(true);
    expect(hostPermitido('x.trycloudflare.com', ['*.trycloudflare.com'])).toBe(true);
    expect(hostPermitido('loja.ao', ['localhost'])).toBe(false);
    expect(hostPermitido('loja.ao', ['*'])).toBe(true);
  });

  it('avisa quando o host do site não está em allowedHosts', () => {
    const p = verificarServidor(config(), { ssr: true, allowedHosts: [] }, false);
    expect(p).toEqual([
      'angular.json: security.allowedHosts não inclui "loja.ao" — o SSR cai para render no cliente (ou NG_ALLOWED_HOSTS / allowedHosts no server.ts)',
    ]);
    expect(verificarServidor(config(), { ssr: true, allowedHosts: ['loja.ao'] }, false)).toEqual(
      [],
    );
    expect(verificarServidor(config(), { ssr: false, allowedHosts: [] }, false)).toEqual([]);
  });

  it('"auto" só com localhost: avisa e sugere o curinga do túnel', () => {
    const c = config({ site: { url: 'auto', name: 'L' } });
    expect(verificarServidor(c, { ssr: true, allowedHosts: ['localhost'] }, false)[0]).toMatch(
      /\*\.trycloudflare\.com/,
    );
  });

  it('Prerender com domínio de exemplo ou "auto" sem SITE_URL', () => {
    const exemplo = config({ site: { url: 'https://exemplo.ao', name: 'L' } });
    expect(verificarServidor(exemplo, { ssr: true, allowedHosts: [] }, true)).toEqual([
      'app.routes.server.ts: rotas em Prerender com site.url de exemplo — o og:image e o canónico ficam presos ao build (usar RenderMode.Server ou SITE_URL no build)',
    ]);
    expect(verificarServidor(config(), { ssr: true, allowedHosts: ['loja.ao'] }, true)).toEqual([]);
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
