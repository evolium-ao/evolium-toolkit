// @ts-check
import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Verifica que `dist/toolkit` está completo e publicável.
 *
 * Existe porque quase todas as formas de partir o pacote são invisíveis no
 * build: um entry point que não entrou no `exports`, os assets dos schematics
 * que não foram copiados, o `package.json` com `type: module` a apanhar os
 * schematics CommonJS. Nada disto falha aqui — falha no projecto de quem
 * instalar, que é o pior sítio para descobrir.
 */

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, 'dist', 'toolkit');

const ENTRY_POINTS = ['core', 'theme', 'components', 'layouts', 'pages', 'services', 'crud', 'seo'];
const ESTILOS = ['evolium-theme.css', 'evolium-components.css', 'evolium-layouts.css'];
const SCHEMATICS = [
  'collection.json',
  'migrations.json',
  'package.json',
  'ng-add/index.js',
  'ng-add/schema.json',
  'ai-context/index.js',
  'ai-context/schema.json',
  'generators/page/index.js',
  'generators/layout/index.js',
  'generators/ui-component/index.js',
  'generators/resource-plugin/index.js',
];

/** @type {string[]} */
const problemas = [];

const existe = async (/** @type {string} */ caminho) => {
  try {
    await stat(join(dist, caminho));
    return true;
  } catch {
    return false;
  }
};

const exigir = async (/** @type {string} */ caminho, /** @type {string} */ porque) => {
  if (!(await existe(caminho))) problemas.push(`${caminho} em falta — ${porque}`);
};

// ---------------------------------------------------------------- package.json
const pkg = JSON.parse(await readFile(join(dist, 'package.json'), 'utf-8'));

if (pkg.name !== '@evolium-kit/toolkit') {
  problemas.push(`nome do pacote inesperado: ${pkg.name}`);
}

/*
 * Publicado no npm público, para se instalar sem token. Um `access` que não
 * seja `public` faz o `npm publish` de um pacote com scope falhar (402).
 */
if (pkg.publishConfig?.registry !== 'https://registry.npmjs.org') {
  problemas.push('publishConfig.registry não aponta para o npm público (registry.npmjs.org)');
}

if (pkg.publishConfig?.access !== 'public') {
  problemas.push('publishConfig.access não é "public" — o pacote não ficaria instalável sem token');
}

/*
 * A provenance do npm compara o `repository.url` com o repositório onde o
 * workflow corre; se não coincidirem, o publish falha com 422.
 */
if (pkg.repository?.url !== 'git+https://github.com/evolium-ao/evolium-toolkit.git') {
  problemas.push(`repository.url inesperado (${pkg.repository?.url}) — a provenance falharia`);
}

// A Apache-2.0 exige que o texto da licença acompanhe o código distribuído.
if (pkg.license !== 'Apache-2.0') {
  problemas.push(`licença inesperada: ${pkg.license}`);
}
await exigir('LICENSE', 'a Apache-2.0 exige o texto da licença no pacote');

if (pkg.schematics !== './schematics/collection.json') {
  problemas.push('campo "schematics" em falta — o `ng add` não seria encontrado');
}

/*
 * O CLI `evo-seo` (ver seo/README.md) é o que o `prebuild` do consumidor chama.
 * O ng-packagr copia o campo `bin`, mas os ficheiros só chegam pelos `assets`
 * do ng-package.json — sem eles, o `npm run build` do consumidor falharia.
 */
for (const [nome, alvo] of Object.entries(pkg.bin ?? {})) {
  await exigir(String(alvo).replace(/^\.\//, ''), `alvo do bin "${nome}"`);
}
if (!pkg.bin?.['evo-seo']) {
  problemas.push('bin "evo-seo" em falta — o prebuild do consumidor falharia');
}
await exigir('bin/evo-seo-lib.mjs', 'importado pelo bin evo-seo');

// ------------------------------------------------------------- entry points
for (const ep of ENTRY_POINTS) {
  await exigir(`${ep}/package.json`, 'entry point não foi construído');

  if (!pkg.exports?.[`./${ep}`]) {
    problemas.push(`exports["./${ep}"] em falta — o import falharia no consumidor`);
  }
}

// ------------------------------------------------------------------ estilos
for (const estilo of ESTILOS) {
  await exigir(`styles/${estilo}`, 'folha de estilos não foi copiada');
}

/*
 * Sem esta entrada, `@import '@evolium-kit/toolkit/styles/…'` falha no
 * consumidor com "path is not exported" — mesmo com os ficheiros presentes.
 * No workspace de desenvolvimento não se nota, porque o playground importa
 * por caminho relativo ao dist e não passa pelo `exports`.
 */
if (!pkg.exports?.['./styles/*']) {
  problemas.push('exports["./styles/*"] em falta — as folhas não seriam importáveis');
}

/*
 * O ng-packagr escreve um .npmignore com `**​/package.json`, o que apagaria o
 * package.json dos schematics do tarball e faria o `ng add` voltar a ser
 * tratado como ESM. A excepção é acrescentada no build.
 */
const npmignore = await readFile(join(dist, '.npmignore'), 'utf-8').catch(() => '');
if (!npmignore.includes('!schematics/package.json')) {
  problemas.push(
    '.npmignore sem a excepção "!schematics/package.json" — o `ng add` falharia no pacote instalado',
  );
}

// --------------------------------------------------------------- schematics
for (const ficheiro of SCHEMATICS) {
  await exigir(`schematics/${ficheiro}`, 'asset de schematics não foi copiado');
}

/*
 * O ng-packagr marca o pacote como ESM. Os schematics são CommonJS, por isso
 * precisam de um package.json local a dizê-lo — sem ele, o `ng add` morre com
 * "exports is not defined in ES module scope".
 */
if (await existe('schematics/package.json')) {
  const schematicsPkg = JSON.parse(
    await readFile(join(dist, 'schematics', 'package.json'), 'utf-8'),
  );
  if (schematicsPkg.type !== 'commonjs') {
    problemas.push('schematics/package.json não declara type: commonjs — o `ng add` falharia');
  }
}

// ------------------------------------------------------- guia para agentes
/*
 * O AGENTS.md é o que dá ao agente de IA do projecto consumidor a visão da
 * toolkit (ver docs/ai-context.md). Um guia de outra versão, ou que cite um
 * ficheiro que não foi para o pacote, engana-o em silêncio.
 */
const guia = await readFile(join(dist, 'AGENTS.md'), 'utf-8').catch(() => null);
if (guia === null) {
  problemas.push('AGENTS.md em falta — correr npm run gen:agents depois do build');
} else {
  if (!guia.startsWith(`# @evolium-kit/toolkit ${pkg.version} `)) {
    problemas.push(`AGENTS.md não é da versão ${pkg.version} — foi gerado antes do build`);
  }
  const citados = new Set(
    [...guia.matchAll(/`([\w./-]+\.(?:md|d\.ts|css|json))`/g)]
      .map((m) => m[1])
      // `styles.css` e `seo.config.json` são ficheiros do projecto consumidor, não do pacote.
      .filter(
        (c) =>
          !c.includes('<') && !c.startsWith('.') && c !== 'styles.css' && c !== 'seo.config.json',
      ),
  );
  for (const caminho of citados) {
    await exigir(caminho, 'citado no AGENTS.md');
  }
}

// --------------------------------------------------------------------- saída
if (problemas.length > 0) {
  console.error('[evo] o artefacto está incompleto:\n');
  for (const problema of problemas) console.error(`  ✗ ${problema}`);
  console.error('');
  process.exit(1);
}

console.log(
  `[evo] artefacto verificado: ${ENTRY_POINTS.length} entry points, ` +
    `${ESTILOS.length} folhas de estilo, ${SCHEMATICS.length} ficheiros de schematics.`,
);
