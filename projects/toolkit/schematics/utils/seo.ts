import { Rule, SchematicContext, Tree, chain, noop } from '@angular-devkit/schematics';
import { addRootProvider, updateWorkspace } from '@schematics/angular/utility';
import { JSONFile } from '@schematics/angular/utility/json-file';
import { posix } from 'node:path';
import { TOOLKIT } from './constants';
import { acrescentarImport } from './routes';

/** O mesmo valor que o CLI `evo-seo` reconhece como "por configurar". */
export const URL_POR_CONFIGURAR = 'https://exemplo.ao';

export interface OpcoesSeo {
  readonly seo?: boolean;
  readonly siteUrl?: string;
  readonly siteName?: string;
  readonly authRoutes: boolean;
}

interface Projecto {
  readonly nome: string;
  /** Raiz do projecto no workspace ('' na aplicação por omissão). */
  readonly raiz: string;
  readonly sourceRoot: string;
}

/**
 * Configura o SEO — nos dois sentidos da pergunta do `ng add`:
 *
 * - **sim**: `seo.config.json` com `indexable: true`;
 * - **não** (omissão): o mesmo, com `indexable: false`. Não é "sem SEO": é o
 *   projecto activamente fora dos motores de busca (`noindex` em tudo), que é
 *   o que um projecto privado precisa.
 *
 * Em ambos: `provideEvoSeo(seoConfig)` no `app.config.ts`, `resolveJsonModule`
 * no `tsconfig.json` e `evo-seo` no `prebuild`, que mantém sitemap, robots e
 * tags por omissão a par a cada build. Idempotente: um `seo.config.json` que
 * já exista nunca é reescrito.
 */
export function addSeo(opcoes: OpcoesSeo, projecto: Projecto): Rule {
  const caminhoConfig = posix.join(projecto.raiz || '', 'seo.config.json');
  return chain([
    criarConfig(opcoes, projecto, caminhoConfig),
    (tree: Tree) =>
      temNoConfig(tree, projecto.sourceRoot, 'provideEvoSeo')
        ? noop()
        : chain([
            addRootProvider(
              projecto.nome,
              ({ code, external }) =>
                code`${external('provideEvoSeo', `${TOOLKIT}/seo`)}(seoConfig)`,
            ),
            importarConfig(projecto.sourceRoot, caminhoConfig),
          ]),
    activarJson(),
    ligarPrebuild(caminhoConfig),
    permitirHost(opcoes.siteUrl, projecto.nome),
  ]);
}

/**
 * Num projecto com SSR, acrescenta o host do `--site-url` (e `localhost`) a
 * `security.allowedHosts`. Sem isto o `@angular/ssr` recusa o domínio e cai
 * para render no cliente sem erro visível: os robôs das redes sociais recebem
 * o `index.html` genérico.
 *
 * Só hosts concretos: nunca `*` nem curingas de túnel, que abririam a porta a
 * SSRF. Com `"auto"` o `evo-seo` avisa e sugere-os para desenvolvimento.
 */
function permitirHost(siteUrl: string | undefined, nomeProjecto: string): Rule {
  let host: string;
  try {
    host = new URL(siteUrl?.trim() ?? '').hostname;
  } catch {
    return noop(); // sem --site-url, "auto" ou inválido
  }
  return updateWorkspace((workspace) => {
    const opcoes = workspace.projects.get(nomeProjecto)?.targets.get('build')?.options;
    if (!opcoes || !(opcoes['server'] || opcoes['ssr'] || opcoes['outputMode'] === 'server'))
      return;
    const seguranca = (opcoes['security'] ?? {}) as { allowedHosts?: string[] };
    const actuais = seguranca.allowedHosts ?? [];
    const hosts = [...new Set([...actuais, 'localhost', host])];
    if (hosts.length !== actuais.length) opcoes['security'] = { ...seguranca, allowedHosts: hosts };
  });
}

function criarConfig(opcoes: OpcoesSeo, projecto: Projecto, caminho: string): Rule {
  return (tree: Tree, context: SchematicContext) => {
    if (tree.exists(caminho)) {
      context.logger.info(`[evo] ${caminho} já existe; não foi alterado.`);
      return;
    }
    const indexavel = opcoes.seo === true;
    const nome = opcoes.siteName?.trim() || projecto.nome;
    const relativoAoConfig = (c: string) => posix.relative(projecto.raiz || '.', c) || '.';
    const publico = posix.join(projecto.raiz || '', 'public');
    const temPublico =
      tree.getDir(publico).subfiles.length + tree.getDir(publico).subdirs.length > 0;

    const config = {
      indexable: indexavel,
      site: {
        url: (opcoes.siteUrl?.trim() || URL_POR_CONFIGURAR).replace(/\/+$/, ''),
        name: nome,
        description: '',
        locale: 'pt_AO',
        titleTemplate: `%s | ${nome}`,
      },
      pages: indexavel ? { '/': { title: nome, description: '' } } : {},
      exclude: [...(opcoes.authRoutes ? ['/auth'] : []), '/_evo'],
      outDir: relativoAoConfig(temPublico ? publico : posix.join(projecto.sourceRoot, 'assets')),
      index: relativoAoConfig(posix.join(projecto.sourceRoot, 'index.html')),
      routes: relativoAoConfig(posix.join(projecto.sourceRoot, 'app', 'app.routes.ts')),
    };
    tree.create(caminho, `${JSON.stringify(config, null, 2)}\n`);
  };
}

/** `import seoConfig from '../../seo.config.json';` no `app.config.ts`. */
function importarConfig(sourceRoot: string, caminhoConfig: string): Rule {
  return (tree: Tree, context: SchematicContext) => {
    const appConfig = `${sourceRoot}/app/app.config.ts`;
    const conteudo = tree.read(appConfig)?.toString('utf-8');
    if (conteudo === undefined) {
      context.logger.warn(`[evo] ${appConfig} não encontrado; importa o seo.config.json à mão.`);
      return;
    }
    if (/import\s+seoConfig\s+from/.test(conteudo)) return;
    let relativo = posix.relative(posix.join(sourceRoot, 'app'), caminhoConfig);
    if (!relativo.startsWith('.')) relativo = `./${relativo}`;
    tree.overwrite(appConfig, acrescentarImport(conteudo, `import seoConfig from '${relativo}';`));
  };
}

/** O `import` de JSON precisa de `resolveJsonModule`; o `tsconfig.json` tem comentários, daí o `JSONFile`. */
function activarJson(): Rule {
  return (tree: Tree, context: SchematicContext) => {
    if (!tree.exists('tsconfig.json')) {
      context.logger.warn('[evo] tsconfig.json não encontrado; activa "resolveJsonModule" à mão.');
      return;
    }
    const tsconfig = new JSONFile(tree, 'tsconfig.json');
    if (tsconfig.get(['compilerOptions', 'resolveJsonModule']) !== true) {
      tsconfig.modify(['compilerOptions', 'resolveJsonModule'], true);
    }
  };
}

/**
 * `evo-seo` no `prebuild`, encadeado com o que lá estiver.
 *
 * O npm corre o `prebuild` na raiz do workspace: com a aplicação em
 * `projects/<app>/`, o `seo.config.json` também lá está, e sem `--config` o
 * CLI não o encontraria e partia o `npm run build`.
 */
function ligarPrebuild(caminhoConfig: string): Rule {
  return (tree: Tree, context: SchematicContext) => {
    if (!tree.exists('package.json')) return;
    const comando =
      caminhoConfig === 'seo.config.json' ? 'evo-seo' : `evo-seo --config ${caminhoConfig}`;
    const pkg = new JSONFile(tree, 'package.json');
    const actual = pkg.get(['scripts', 'prebuild']);
    const existente = typeof actual === 'string' ? actual.trim() : '';
    const jaLigado = existente
      .split('&&')
      .map((parte) => parte.trim())
      .includes(comando);
    if (jaLigado) return;
    pkg.modify(['scripts', 'prebuild'], existente ? `${comando} && ${existente}` : comando);
    context.logger.info(
      `[evo] "prebuild": ${comando} — sitemap, robots e verificação a cada npm run build.`,
    );
  };
}

function temNoConfig(tree: Tree, sourceRoot: string, simbolo: string): boolean {
  return tree.read(`${sourceRoot}/app/app.config.ts`)?.toString('utf-8').includes(simbolo) ?? false;
}
