#!/usr/bin/env node
// @ts-check
import { existsSync } from 'node:fs';
import { readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import {
  CABECALHO,
  MARCA_SITEMAP,
  aplicarBlocoIndex,
  blocoIndex,
  caminhosIndexaveis,
  extrairRotas,
  gerarRobots,
  gerarSitemap,
  verificar,
} from './evo-seo-lib.mjs';

/**
 * evo-seo — mantém o SEO de um projecto a par do `seo.config.json`.
 *
 * Determinístico e sem IA: corre no `prebuild` (o `ng add` liga-o) e gasta
 * zero tokens. Faz duas coisas:
 *
 * 1. sync  — gera `robots.txt` e `sitemap.xml` na pasta pública e escreve as
 *            tags por omissão no `index.html` (entre marcadores);
 * 2. check — lista o que falta (descrições, títulos, rotas sem entrada), uma
 *            linha por problema. Em silêncio quando está tudo bem.
 *
 * Uso: evo-seo [--config seo.config.json] [--check] [--strict] [--quiet]
 *   --check   só verifica, não escreve nada
 *   --strict  sai com código 1 se houver problemas (para o CI)
 *   --quiet   não diz que ficheiros actualizou
 *
 * Só toca em ficheiros que ele próprio gerou: um robots.txt ou sitemap.xml
 * escrito à mão (sem o cabeçalho do evo-seo) fica como está.
 */

const args = process.argv.slice(2);
const opcao = (/** @type {string} */ nome) => args.includes(nome);
const valor = (/** @type {string} */ nome) => {
  const i = args.indexOf(nome);
  return i === -1 ? undefined : args[i + 1];
};

const caminhoConfig = resolve(valor('--config') ?? 'seo.config.json');
const base = dirname(caminhoConfig);
const rel = (/** @type {string} */ c) => relative(process.cwd(), c).replaceAll('\\', '/') || c;

if (!existsSync(caminhoConfig)) {
  console.error(
    `[evo-seo] ${rel(caminhoConfig)} não existe. Correr "ng add @evolium-kit/toolkit" ` +
      'ou criá-lo à mão (ver node_modules/@evolium-kit/toolkit/seo/README.md).',
  );
  process.exit(1);
}

/** @type {import('./evo-seo-lib.mjs').Config} */
let config;
try {
  config = JSON.parse(await readFile(caminhoConfig, 'utf-8'));
} catch (erro) {
  console.error(
    `[evo-seo] ${rel(caminhoConfig)} não é JSON válido: ${/** @type {Error} */ (erro).message}`,
  );
  process.exit(1);
}

/** @type {string[]} */
const avisos = [];
/** @type {string[]} */
const actualizados = [];

if (!opcao('--check')) await sincronizar();

const problemas = [...avisos, ...verificar(config, await lerRotas())];

if (actualizados.length && !opcao('--quiet')) {
  console.log(`[evo-seo] actualizado: ${actualizados.join(', ')}`);
}
if (problemas.length) {
  console.log(`[evo-seo] ${problemas.length} a rever (${rel(caminhoConfig)}):`);
  for (const p of problemas) console.log(`  - ${p}`);
  if (opcao('--strict')) process.exit(1);
}

// ================================================================== passos

async function sincronizar() {
  const pasta = join(base, config.outDir ?? 'public');
  await mkdir(pasta, { recursive: true });

  await escreverGerado(join(pasta, 'robots.txt'), gerarRobots(config), CABECALHO);

  const sitemap = gerarSitemap(config);
  const caminhoSitemap = join(pasta, 'sitemap.xml');
  if (sitemap) {
    const n = caminhosIndexaveis(config).length;
    await escreverGerado(
      caminhoSitemap,
      sitemap,
      MARCA_SITEMAP,
      `sitemap.xml (${n} ${n === 1 ? 'página' : 'páginas'})`,
    );
  } else if (existsSync(caminhoSitemap)) {
    // Projecto passou a privado: um sitemap antigo anunciaria as páginas.
    const actual = await readFile(caminhoSitemap, 'utf-8');
    if (actual.includes(MARCA_SITEMAP)) {
      await rm(caminhoSitemap);
      actualizados.push('sitemap.xml (removido)');
    }
  }

  const caminhoIndex = join(base, config.index ?? 'src/index.html');
  if (!existsSync(caminhoIndex)) {
    avisos.push(`${rel(caminhoIndex)} não existe — definir "index" no seo.config.json`);
    return;
  }
  const html = await readFile(caminhoIndex, 'utf-8');
  const novo = aplicarBlocoIndex(html, blocoIndex(config));
  if (novo === null) avisos.push(`${rel(caminhoIndex)} sem </head>; tags por omissão não escritas`);
  else if (novo !== html) {
    await writeFile(caminhoIndex, novo, 'utf-8');
    actualizados.push(rel(caminhoIndex));
  }
}

/**
 * @param {string} caminho
 * @param {string} conteudo
 * @param {string} marca  o que identifica um ficheiro gerado pelo evo-seo
 * @param {string} [nome]
 */
async function escreverGerado(caminho, conteudo, marca, nome) {
  const actual = existsSync(caminho) ? await readFile(caminho, 'utf-8') : null;
  if (actual !== null && !actual.includes(marca)) {
    avisos.push(
      `${rel(caminho)} foi escrito à mão; não foi alterado (apagá-lo para o evo-seo o gerir)`,
    );
    return;
  }
  if (actual?.replace(/\r\n/g, '\n') === conteudo) return;
  await writeFile(caminho, conteudo, 'utf-8');
  actualizados.push(nome ?? rel(caminho));
}

/**
 * Lê as rotas com o TypeScript do próprio projecto (todo o projecto Angular o
 * tem). Sem ele, ou sem ficheiro de rotas, a comparação com `pages` fica de
 * fora — o resto continua.
 * @returns {Promise<string[] | null>}
 */
async function lerRotas() {
  if (!config.indexable) return null;
  const caminho = join(base, config.routes ?? 'src/app/app.routes.ts');
  if (!existsSync(caminho)) return null;
  let ts;
  try {
    ts = createRequire(join(base, 'package.json'))('typescript');
  } catch {
    return null;
  }
  return extrairRotas(await readFile(caminho, 'utf-8'), ts);
}
