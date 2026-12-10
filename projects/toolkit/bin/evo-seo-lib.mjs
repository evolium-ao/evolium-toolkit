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

/** @typedef {{ title?: string, description?: string, keywords?: string[], image?: string, noindex?: boolean, source?: string }} Pagina */
/** @typedef {{ url: string, name: string, description?: string, image?: string, locale?: string, twitter?: string }} Site */
/** @typedef {{ indexable: boolean, site: Site, pages?: Record<string, Pagina>, exclude?: string[], outDir?: string, index?: string, routes?: string }} Config */

export const CABECALHO = '# Gerado por evo-seo a partir do seo.config.json — não editar à mão.';
export const MARCA_SITEMAP =
  '<!-- Gerado por evo-seo a partir do seo.config.json — não editar à mão. -->';
export const INICIO_INDEX = '<!-- evo-seo:inicio (gerado a partir do seo.config.json) -->';
export const FIM_INDEX = '<!-- evo-seo:fim -->';

/** URL de exemplo que o `ng add` escreve; o `check` avisa enquanto lá estiver. */
export const URL_POR_CONFIGURAR = 'https://exemplo.ao';

/** `site.url` que usa a origem do pedido em runtime; o CLI precisa então de `SITE_URL`. */
export const URL_AUTO = 'auto';

export const DESCRICAO_MIN = 120;
export const DESCRICAO_MAX = 160;

/** Acima disto o WhatsApp não mostra a imagem de partilha. */
export const IMAGEM_MAX_BYTES = 300 * 1024;

/**
 * O `site.url` que o CLI usa: `SITE_URL` (variável de ambiente) sobrepõe o
 * `seo.config.json` sem o editar. Devolve a configuração com esse URL.
 * @param {Config} config
 * @param {string | undefined} siteUrlAmbiente
 * @returns {Config}
 */
export function comSiteUrl(config, siteUrlAmbiente) {
  const url = siteUrlAmbiente?.trim().replace(/\/+$/, '');
  return url ? { ...config, site: { ...config.site, url } } : config;
}

/** `true` se o CLI sabe o domínio (não é `"auto"` sem `SITE_URL`). @param {Config} config */
export function temDominio(config) {
  return config.site?.url !== URL_AUTO;
}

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
 * Caminhos que entram no sitemap: estáticos, não excluídos e sem `noindex`,
 * mais os de cada padrão `:param` com `source` (um por item). Vazio num
 * projecto não indexável.
 * @param {Config} config
 * @param {Record<string, unknown[]>} [fontes]  itens de cada `source`, por chave de `pages`
 */
export function caminhosIndexaveis(config, fontes = {}) {
  if (!config.indexable) return [];
  /** @type {Set<string>} */
  const caminhos = new Set();
  for (const [chave, p] of Object.entries(config.pages ?? {})) {
    if (p.noindex) continue;
    const lista = chave.includes(':') ? expandirPadrao(chave, fontes[chave] ?? []) : [chave];
    for (const c of lista) {
      if (!excluido(config.exclude, c)) caminhos.add(normalizar(c));
    }
  }
  return [...caminhos].sort();
}

/**
 * Troca cada `:nome` de um padrão pelo valor do item: `item.nome`, ou o
 * próprio item se for texto ou número. Itens sem algum dos valores ficam de
 * fora. Os valores são codificados para URL.
 * @param {string} padrao  ex.: `/produtos/:slug`
 * @param {unknown[]} itens
 */
export function expandirPadrao(padrao, itens) {
  /** @type {string[]} */
  const caminhos = [];
  for (const item of itens) {
    let completo = true;
    const caminho = padrao.replace(/:([A-Za-z_$][\w$]*)/g, (_, nome) => {
      const valor =
        typeof item === 'string' || typeof item === 'number'
          ? item
          : item && typeof item === 'object'
            ? /** @type {Record<string, unknown>} */ (item)[nome]
            : undefined;
      if ((typeof valor !== 'string' && typeof valor !== 'number') || valor === '') {
        completo = false;
        return '';
      }
      return encodeURIComponent(String(valor));
    });
    if (completo) caminhos.push(caminho);
  }
  return caminhos;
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
  // Sem domínio conhecido (`"auto"` sem `SITE_URL`) não há sitemap a apontar.
  return [
    CABECALHO,
    'User-agent: *',
    'Allow: /',
    '',
    ...(temDominio(config) ? [`Sitemap: ${absoluto(config.site.url, '/sitemap.xml')}`, ''] : []),
  ].join('\n');
}

/**
 * O sitemap.xml, ou `null` num projecto não indexável ou sem domínio conhecido.
 * Sem `lastmod`: uma data que fosse sempre a do build seria pior do que nenhuma.
 * @param {Config} config
 * @param {Record<string, unknown[]>} [fontes]  ver `caminhosIndexaveis`
 */
export function gerarSitemap(config, fontes) {
  if (!config.indexable || !temDominio(config)) return null;
  const urls = caminhosIndexaveis(config, fontes).map(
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
  // Com `"auto"` sem `SITE_URL` não há URL absoluto: og:url e og:image ficam
  // para o runtime (que conhece a origem do pedido).
  const abs = (/** @type {string | undefined} */ url) =>
    url && temDominio(config) ? absoluto(config.site.url, url) : undefined;
  /** @type {[string, string, string | undefined][]} */
  const tags = config.indexable
    ? [
        ['name', 'robots', 'index,follow'],
        ['name', 'description', config.site.description],
        ['property', 'og:type', 'website'],
        ['property', 'og:site_name', config.site.name],
        ['property', 'og:title', config.site.name],
        ['property', 'og:description', config.site.description],
        ['property', 'og:url', abs('/')],
        ['property', 'og:locale', config.site.locale],
        ['property', 'og:image', abs(config.site.image)],
        ['name', 'twitter:card', abs(config.site.image) ? 'summary_large_image' : 'summary'],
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
  if (url === URL_AUTO)
    problemas.push(
      'site.url é "auto" e não há SITE_URL — sitemap.xml não gerado (definir SITE_URL=https://… no build)',
    );
  else if (!/^https?:\/\/[^/]+/i.test(url)) problemas.push(`site.url inválido ("${url}")`);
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
 * As imagens de partilha a verificar: `site.image` e a de cada página
 * indexável, sem repetidas.
 * @param {Config} config
 * @returns {{ onde: string, url: string }[]}
 */
export function imagensDePartilha(config) {
  if (!config.indexable) return [];
  /** @type {Map<string, string>} */
  const imagens = new Map();
  if (config.site?.image) imagens.set(config.site.image, 'site.image');
  for (const [caminho, p] of Object.entries(config.pages ?? {})) {
    if (!p.image || p.noindex || excluido(config.exclude, caminho)) continue;
    if (!imagens.has(p.image)) imagens.set(p.image, caminho);
  }
  return [...imagens].map(([url, onde]) => ({ onde, url }));
}

/**
 * Os problemas de uma imagem de partilha. O WhatsApp (e o Facebook) não
 * mostram WebP, SVG nem AVIF, e ignoram imagens acima de ~300 KB.
 * @param {string} onde  `site.image` ou o caminho da página
 * @param {string} url
 * @param {number | null | undefined} bytes  tamanho no disco; `null` = não existe; `undefined` = não verificado
 */
export function problemasImagem(onde, url, bytes) {
  /** @type {string[]} */
  const problemas = [];
  const ext = url
    .split(/[?#]/)[0]
    ?.match(/\.([a-z0-9]+)$/i)?.[1]
    ?.toLowerCase();
  if (ext && ['webp', 'svg', 'avif'].includes(ext))
    problemas.push(
      `${onde}: imagem ${url} em ${ext.toUpperCase()} — o WhatsApp não a mostra (usar JPG ou PNG)`,
    );
  if (bytes === null) problemas.push(`${onde}: imagem ${url} não existe`);
  else if (bytes !== undefined && bytes > IMAGEM_MAX_BYTES)
    problemas.push(
      `${onde}: imagem ${url} com ${Math.round(bytes / 1024)} KB — o WhatsApp ignora acima de ~300 KB`,
    );
  return problemas;
}

/**
 * Lê do `angular.json` o que interessa ao SSR de um projecto: se tem SSR e o
 * `security.allowedHosts`. Escolhe o projecto cujo `root` é `raiz` (a pasta do
 * `seo.config.json`, relativa ao `angular.json`), ou o único que houver.
 *
 * O `NG_ALLOWED_HOSTS` (separado por vírgulas) junta-se à lista, como faz o
 * `@angular/ssr`: sem isto, quem o define no build teria um falso aviso.
 * @param {any} angularJson
 * @param {string} raiz  `''` na raiz do workspace
 * @param {string} [ngAllowedHosts]  a variável de ambiente `NG_ALLOWED_HOSTS`
 * @returns {{ ssr: boolean, allowedHosts: string[] } | null}
 */
export function servidorDoAngularJson(angularJson, raiz, ngAllowedHosts) {
  const projectos = Object.values(angularJson?.projects ?? {}).filter(
    (p) => /** @type {any} */ (p)?.projectType === 'application',
  );
  const alvo = normalizar(raiz);
  const projecto = /** @type {any} */ (
    projectos.find((p) => normalizar(/** @type {any} */ (p).root ?? '') === alvo) ??
      (projectos.length === 1 ? projectos[0] : undefined)
  );
  const opcoes = projecto?.architect?.build?.options;
  if (!opcoes) return null;
  return {
    ssr: !!opcoes.server || opcoes.outputMode === 'server' || !!opcoes.ssr,
    allowedHosts: [
      ...(opcoes.security?.allowedHosts ?? []),
      ...(ngAllowedHosts ?? '')
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean),
    ],
  };
}

/** A mesma regra do `@angular/ssr`: `*`, nome exacto ou `*.dominio`. @param {string} host @param {string[]} lista */
export function hostPermitido(host, lista) {
  return lista.some(
    (h) => h === '*' || h === host || (h.startsWith('*.') && host.endsWith(h.slice(1))),
  );
}

/**
 * Avisos sobre o servidor (SSR) que partem a pré-visualização sem erro visível:
 *
 * - host do site fora de `allowedHosts`: o `@angular/ssr` recusa o pedido e
 *   cai para render no cliente; os robôs vêem o index.html genérico;
 * - rotas em `Prerender` sem domínio fixo: o HTML gerado no build fica com o
 *   domínio de exemplo (ou sem domínio) para sempre.
 * @param {Config} config  já com o `SITE_URL` aplicado
 * @param {{ ssr: boolean, allowedHosts: string[] } | null} servidor
 * @param {boolean} temPrerender  `app.routes.server.ts` usa `RenderMode.Prerender`
 */
export function verificarServidor(config, servidor, temPrerender) {
  /** @type {string[]} */
  const problemas = [];
  if (!config.indexable || !servidor?.ssr) return problemas;
  const url = config.site?.url ?? '';
  const alternativa = '(ou NG_ALLOWED_HOSTS / allowedHosts no server.ts)';

  if (url === URL_AUTO) {
    if (!servidor.allowedHosts.some((h) => h !== 'localhost'))
      problemas.push(
        'angular.json: security.allowedHosts só tem localhost — com site.url "auto", o SSR cai para ' +
          `render no cliente noutros domínios ${alternativa}; túnel em desenvolvimento: "*.trycloudflare.com"`,
      );
  } else {
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      // site.url inválido: já assinalado por verificar().
    }
    if (
      host &&
      host !== new URL(URL_POR_CONFIGURAR).hostname &&
      !hostPermitido(host, servidor.allowedHosts)
    )
      problemas.push(
        `angular.json: security.allowedHosts não inclui "${host}" — o SSR cai para render no cliente ${alternativa}`,
      );
  }

  const exemplo = url.replace(/\/+$/, '') === URL_POR_CONFIGURAR;
  if (temPrerender && (exemplo || url === URL_AUTO))
    problemas.push(
      `app.routes.server.ts: rotas em Prerender com site.url ${exemplo ? 'de exemplo' : '"auto" sem SITE_URL'} — ` +
        'o og:image e o canónico ficam presos ao build (usar RenderMode.Server ou SITE_URL no build)',
    );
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
