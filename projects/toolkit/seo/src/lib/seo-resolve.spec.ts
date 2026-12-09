import { describe, expect, it } from 'vitest';
import {
  absoluteSeoUrl,
  findSeoPage,
  isSeoExcluded,
  normalizeSeoPath,
  resolveSeo,
  serializeJsonLd,
} from './seo-resolve';
import { EvoSeoConfig } from './seo.model';

const CONFIG: EvoSeoConfig = {
  indexable: true,
  site: {
    url: 'https://exemplo.ao/',
    name: 'Exemplo',
    description: 'Descrição do site.',
    image: '/og.png',
    titleTemplate: '%s | Exemplo',
  },
  pages: {
    '/': { title: 'Exemplo', description: 'Página inicial.' },
    '/precos': { title: 'Preços', description: 'Os preços.', keywords: ['preços', 'precos'] },
    '/artigos/:id': { type: 'article' },
    '/artigos/destaque': { title: 'Destaque' },
  },
  exclude: ['/auth', '/painel'],
};

describe('normalizeSeoPath', () => {
  it('tira query, fragmento e barra final', () => {
    expect(normalizeSeoPath('/precos/?a=1#x')).toBe('/precos');
    expect(normalizeSeoPath('precos')).toBe('/precos');
    expect(normalizeSeoPath('/')).toBe('/');
    expect(normalizeSeoPath('')).toBe('/');
  });
});

describe('findSeoPage', () => {
  it('encontra a chave exacta', () => {
    expect(findSeoPage(CONFIG.pages, '/precos')?.title).toBe('Preços');
  });

  it('aceita segmentos dinâmicos', () => {
    expect(findSeoPage(CONFIG.pages, '/artigos/42')?.type).toBe('article');
  });

  it('a chave exacta vence o padrão', () => {
    expect(findSeoPage(CONFIG.pages, '/artigos/destaque')?.title).toBe('Destaque');
  });

  it('não confunde propriedades do Object.prototype com páginas', () => {
    expect(findSeoPage(CONFIG.pages, '/constructor')).toBeUndefined();
  });
});

describe('isSeoExcluded', () => {
  it('exclui o prefixo e os filhos, não os parecidos', () => {
    expect(isSeoExcluded(CONFIG.exclude, '/auth')).toBe(true);
    expect(isSeoExcluded(CONFIG.exclude, '/auth/login')).toBe(true);
    expect(isSeoExcluded(CONFIG.exclude, '/autor')).toBe(false);
  });
});

describe('absoluteSeoUrl', () => {
  it('junta ao site sem barras duplicadas e respeita absolutos', () => {
    expect(absoluteSeoUrl('https://exemplo.ao/', '/og.png')).toBe('https://exemplo.ao/og.png');
    expect(absoluteSeoUrl('https://exemplo.ao', 'https://cdn.ao/x.png')).toBe(
      'https://cdn.ao/x.png',
    );
  });
});

describe('resolveSeo', () => {
  it('aplica o modelo do título, mas não repete o nome do site', () => {
    expect(resolveSeo(CONFIG, '/precos').title).toBe('Preços | Exemplo');
    expect(resolveSeo(CONFIG, '/').title).toBe('Exemplo');
  });

  it('usa o título da rota quando a página não tem um', () => {
    expect(resolveSeo(CONFIG, '/contactos', { routeTitle: 'Contactos' }).title).toBe(
      'Contactos | Exemplo',
    );
  });

  it('precedência: site → pages → data.seo → set()', () => {
    const tags = resolveSeo(CONFIG, '/precos', {
      routeData: { description: 'Da rota.' },
      override: { title: 'Do set' },
    });
    expect(tags.description).toBe('Da rota.');
    expect(tags.title).toBe('Do set | Exemplo');
    expect(resolveSeo(CONFIG, '/sem-entrada').description).toBe('Descrição do site.');
  });

  it('texto vazio (o que o ng add deixa por preencher) conta como ausente', () => {
    const config = { ...CONFIG, pages: { '/': { title: '', description: '', image: '' } } };
    const tags = resolveSeo(config, '/', { routeTitle: 'Início' });
    expect(tags.description).toBe('Descrição do site.');
    expect(tags.image).toBe('https://exemplo.ao/og.png');
    expect(tags.title).toBe('Início | Exemplo');
  });

  it('página indexável: canónico, imagem absoluta e JSON-LD do site', () => {
    const tags = resolveSeo(CONFIG, '/precos?x=1');
    expect(tags.robots).toBe('index,follow');
    expect(tags.canonical).toBe('https://exemplo.ao/precos');
    expect(tags.image).toBe('https://exemplo.ao/og.png');
    expect(tags.keywords).toBe('preços, precos');
    expect(tags.jsonLd.map((j) => j['@type'])).toEqual(['WebSite', 'Organization']);
  });

  it('caminho excluído: noindex, sem canónico nem JSON-LD', () => {
    const tags = resolveSeo(CONFIG, '/painel/facturas');
    expect(tags.robots).toBe('noindex,nofollow');
    expect(tags.canonical).toBeUndefined();
    expect(tags.jsonLd).toEqual([]);
  });

  it('projecto não indexável: noindex em todas as páginas', () => {
    const tags = resolveSeo({ ...CONFIG, indexable: false }, '/precos');
    expect(tags.robots).toBe('noindex,nofollow');
    expect(tags.canonical).toBeUndefined();
  });
});

describe('serializeJsonLd', () => {
  it('escapa < para um texto não fechar o <script>', () => {
    const texto = serializeJsonLd([{ name: '</script><script>alert(1)</script>' }]);
    expect(texto).not.toContain('<');
    expect(JSON.parse(texto).name).toBe('</script><script>alert(1)</script>');
  });
});
