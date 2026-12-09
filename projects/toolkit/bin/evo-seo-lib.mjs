// @ts-check
/**
 * Partes puras do CLI `evo-seo`: sem disco, sem processo. Testadas em
 * `tools/evo-seo-lib.spec.mjs`.
 *
 * Este ficheiro vai no pacote publicado (`bin/`) e corre no projecto
 * consumidor, em Node puro: não pode importar nada de Angular nem da toolkit.
 * As regras de caminho (normalização, `exclude`, padrões `:param`) replicam as
 * de `seo/src/lib/seo-resolve.ts` — se mudarem lá, mudam aqui.
 */

/** @typedef {{ title?: string, description?: string, keywords?: string[], image?: string, noindex?: boolean }} Pagina */
/** @typedef {{ url: string, name: string, description?: string, image?: string, locale?: string, twitter?: string }} Site */
/** @typedef {{ indexable: boolean, site: Site, pages?: Record<string, Pagina>, exclude?: string[], outDir?: string, index?: string, routes?: string }} Config */

export const CABECALHO = '# Gerado por evo-seo a partir do seo.config.json — não editar à mão.';
export const MARCA_SITEMAP =
  '<!-- Gerado por evo-seo a partir do seo.config.json — não editar à mão. -->';
export const INICIO_INDEX = '<!-- evo-seo:inicio (gerado a partir do seo.config.json) -->';
export const FIM_INDEX = '<!-- evo-seo:fim -->';

/** URL de exemplo que o `ng add` escreve; o `check` avisa enquanto lá estiver. */
export const URL_POR_CONFIGURAR = 'https://exemplo.ao';

export const DESCRICAO_MIN = 120;
export const DESCRICAO_MAX = 160;

/** @param {string} url */
export function normalizar(url) {
  const semExtra = url.split(/[?#]/)[0] ?? '';
  const comBarra = semExtra.startsWith('/') ? semExtra : `/${semExtra}`;
  return comBarra.length > 1 ? comBarra.replace(/\/+$/, '') || '/' : comBarra;
}

/** @param {string[] | undefined} exclude @param {string} caminho */
export function excluido(exclude, caminho) {
  const alvo = normalizar(caminho);
  return (exclude ?? []).some((prefixo) => {
    const p = normalizar(prefixo);
    return p === '/' || alvo === p || alvo.startsWith(`${p}/`);
  });
}

/** @param {Config['pages']} pages @param {string} caminho */
export function encontrarPagina(pages, caminho) {
  if (!pages) return undefined;
  const alvo = normalizar(caminho);
  if (Object.prototype.hasOwnProperty.call(pages, alvo)) return pages[alvo];
  const segmentos = alvo.split('/');
  for (const [chave, pagina] of Object.entries(pages)) {
    if (!chave.includes(':')) continue;
    const padrao = normalizar(chave).split('/');
    if (padrao.length !== segmentos.length) continue;
    if (padrao.every((p, i) => p.startsWith(':') || p === segmentos[i])) return pagina;
  }
  return undefined;
}

/** @param {string} site @param {string} url */
export function absoluto(site, url) {
  if (/^https?:\/\//i.test(url)) return url;
  return `${site.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
}

/** @param {string} texto */
function escaparXml(texto) {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Caminhos que entram no sitemap: estáticos (sem `:param`), não excluídos e
 * sem `noindex`. Vazio num projecto não indexável.
 * @param {Config} config
 */
export function caminhosIndexaveis(config) {
  if (!config.indexable) return [];
  return Object.entries(config.pages ?? {})
    .filter(
      ([caminho, p]) => !caminho.includes(':') && !p.noindex && !excluido(config.exclude, caminho),
    )
    .map(([caminho]) => normalizar(caminho))
    .sort();
}

/**
 * O robots.txt. Num projecto privado o rastreio fica **permitido**: um robô
 * bloqueado aqui nunca chega a ler o `noindex` das páginas, e o Google pode
 * listar na mesma um URL bloqueado que tenha ligações de fora.
 * @param {Config} config
 */
export function gerarRobots(config) {
  if (!config.indexable) {
    return [
      CABECALHO,
      '# Projecto não indexável: as páginas levam <meta name="robots" content="noindex,nofollow">.',
      '# O rastreio fica permitido de propósito — bloqueado, o robô nunca veria o noindex.',
      'User-agent: *',
      'Allow: /',
      '',
    ].join('\n');
  }
  // Os `exclude` NÃO levam `Disallow`: pela mesma razão do projecto privado (o
  // robô tem de chegar à página para ler o `noindex`), e para não anunciar
  // num ficheiro público que caminhos como /painel existem.
  return [
    CABECALHO,
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${absoluto(config.site.url, '/sitemap.xml')}`,
    '',
  ].join('\n');
}

/**
 * O sitemap.xml, ou `null` num projecto não indexável. Sem `lastmod`: uma data
 * que fosse sempre a do build seria pior do que nenhuma.
 * @param {Config} config
 */
export function gerarSitemap(config) {
  if (!config.indexable) return null;
  const urls = caminhosIndexaveis(config).map(
    (c) => `  <url><loc>${escaparXml(absoluto(config.site.url, c))}</loc></url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    MARCA_SITEMAP,
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * As tags por omissão no `index.html`. Existem para o que não executa
 * JavaScript (pré-visualização no WhatsApp, Facebook, LinkedIn) numa app sem
 * SSR, e para o `noindex` estar no HTML antes de a app arrancar. A app
 * actualiza-as por página (o `Meta` do Angular reutiliza a tag existente).
 * @param {Config} config
 */
export function blocoIndex(config) {
  /** @type {[string, string, string | undefined][]} */
  const tags = config.indexable
    ? [
        ['name', 'robots', 'index,follow'],
        ['name', 'description', config.site.description],
        ['property', 'og:type', 'website'],
        ['property', 'og:site_name', config.site.name],
        ['property', 'og:title', config.site.name],
        ['property', 'og:description', config.site.description],
        ['property', 'og:url', absoluto(config.site.url, '/')],
        ['property', 'og:locale', config.site.locale],
        ['property', 'og:image', config.site.image && absoluto(config.site.url, config.site.image)],
        ['name', 'twitter:card', config.site.image ? 'summary_large_image' : 'summary'],
        ['name', 'twitter:site', config.site.twitter],
      ]
    : [['name', 'robots', 'noindex,nofollow']];

  const linhas = tags
    .filter(([, , valor]) => !!valor)
    .map(
      ([atr, nome, valor]) => `<meta ${atr}="${nome}" content="${escaparXml(String(valor))}" />`,
    );
  return [INICIO_INDEX, ...linhas, FIM_INDEX];
}

/**
 * Escreve o bloco no `index.html`: substitui o que estiver entre os
 * marcadores, ou insere-o antes de `</head>`. Devolve `null` se não houver
 * `</head>`.
 * @param {string} html
 * @param {string[]} bloco
 */
export function aplicarBlocoIndex(html, bloco) {
  // Respeita o fim de linha do ficheiro (CRLF no Windows com autocrlf).
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const inicio = html.indexOf(INICIO_INDEX);
  const fim = html.indexOf(FIM_INDEX);
  if (inicio !== -1 && fim > inicio) {
    // Igual a menos de espaços (ex.: o Prettier partiu uma <meta> longa em
    // várias linhas)? Não se toca: reescrever criaria um ciclo build ↔ Prettier.
    const actual = html.slice(inicio, fim + FIM_INDEX.length);
    if (semEspacos(actual) === semEspacos(bloco.join('\n'))) return html;
    const linhaInicio = html.lastIndexOf('\n', inicio) + 1;
    const indent = html.slice(linhaInicio, inicio);
    return (
      html.slice(0, inicio) + bloco.join(`${eol}${indent}`) + html.slice(fim + FIM_INDEX.length)
    );
  }
  const head = html.search(/<\/head>/i);
  if (head === -1) return null;
  const linhaHead = html.lastIndexOf('\n', head) + 1;
  const indentHead = html.slice(linhaHead, head);
  const indent = `${indentHead}  `;
  return `${html.slice(0, linhaHead)}${indent}${bloco.join(`${eol}${indent}`)}${eol}${html.slice(linhaHead)}`;
}

/** Compara HTML ignorando a formatação: espaços colapsados e nenhum junto de `<`, `>`, `/>`. */
function semEspacos(/** @type {string} */ html) {
  return html.replace(/\s+/g, ' ').replace(/\s*(\/?>|<)\s*/g, '$1');
}

/**
 * Os problemas de SEO, uma linha cada. Vazio quando está tudo bem — é isto
 * que mantém o `prebuild` (e quem o lê) em silêncio.
 * @param {Config} config
 * @param {string[] | null} rotas  caminhos das rotas da app, ou `null` se não se conseguiram ler
 */
export function verificar(config, rotas) {
  /** @type {string[]} */
  const problemas = [];
  if (!config.site?.name) problemas.push('site.name em falta');
  if (!config.indexable) return problemas;

  const url = config.site?.url ?? '';
  if (!/^https?:\/\/[^/]+/i.test(url)) problemas.push(`site.url inválido ("${url}")`);
  else if (url.replace(/\/+$/, '') === URL_POR_CONFIGURAR)
    problemas.push(`site.url ainda é o exemplo (${URL_POR_CONFIGURAR}) — pôr o domínio público`);

  const pages = config.pages ?? {};
  const semImagem = !config.site?.image;
  /** @type {Map<string, string>} */
  const titulos = new Map();

  for (const [caminho, p] of Object.entries(pages)) {
    // Padrões (`/artigos/:id`) recebem o texto em runtime, por EvoSeo.set().
    if (p.noindex || caminho.includes(':') || excluido(config.exclude, caminho)) continue;
    if (!p.title) problemas.push(`${caminho}: falta title`);
    if (!p.description) problemas.push(`${caminho}: falta description`);
    else if (p.description.length < DESCRICAO_MIN || p.description.length > DESCRICAO_MAX)
      problemas.push(
        `${caminho}: description com ${p.description.length} caracteres (ideal ${DESCRICAO_MIN}–${DESCRICAO_MAX})`,
      );
    if (semImagem && !p.image)
      problemas.push(`${caminho}: sem imagem de partilha (nem site.image)`);
    if (p.title) {
      const outro = titulos.get(p.title);
      if (outro) problemas.push(`${caminho}: title igual ao de ${outro}`);
      else titulos.set(p.title, caminho);
    }
  }

  for (const rota of rotas ?? []) {
    if (excluido(config.exclude, rota)) continue;
    if (!encontrarPagina(pages, rota)) problemas.push(`${rota}: rota sem entrada em pages`);
  }
  return problemas;
}

/**
 * Lê os caminhos das rotas de um ficheiro de rotas Angular, pela AST do
 * TypeScript (o módulo `ts` é passado, para não ser dependência do pacote).
 *
 * Segue `children` literais; ignora `**`, `redirectTo`, `loadChildren` e
 * spreads (`...evoAuthRoutes()`), que não se conseguem ler sem executar código.
 * @param {string} fonte
 * @param {any} ts
 */
export function extrairRotas(fonte, ts) {
  const ficheiro = ts.createSourceFile('rotas.ts', fonte, ts.ScriptTarget.Latest, true);
  /** @type {Set<string>} */
  const caminhos = new Set();

  /** @param {any} no */
  const propriedade = (no, nome) =>
    no.properties.find(
      (/** @type {any} */ p) => ts.isPropertyAssignment(p) && p.name?.getText(ficheiro) === nome,
    )?.initializer;

  /** @param {any} array @param {string} prefixo */
  const percorrer = (array, prefixo) => {
    for (const el of array.elements) {
      if (!ts.isObjectLiteralExpression(el)) continue;
      const path = propriedade(el, 'path');
      if (path && !ts.isStringLiteralLike(path)) continue;
      const valor = path ? path.text : '';
      if (valor === '**' || propriedade(el, 'redirectTo')) continue;
      const completo = normalizar([prefixo, valor].filter(Boolean).join('/'));
      const filhos = propriedade(el, 'children');
      if (filhos && ts.isArrayLiteralExpression(filhos)) {
        percorrer(filhos, completo === '/' ? '' : completo);
      } else if (propriedade(el, 'component') || propriedade(el, 'loadComponent')) {
        caminhos.add(completo);
      }
    }
  };

  /** @param {any} no */
  const visitar = (no) => {
    if (
      ts.isVariableDeclaration(no) &&
      no.initializer &&
      ts.isArrayLiteralExpression(no.initializer) &&
      (no.type?.getText(ficheiro) === 'Routes' || no.name.getText(ficheiro) === 'routes')
    ) {
      percorrer(no.initializer, '');
    }
    ts.forEachChild(no, visitar);
  };
  visitar(ficheiro);
  return [...caminhos].sort();
}
