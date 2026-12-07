// @ts-check
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import {
  NAO_PUBLICADO,
  PIPELINE,
  changelogTemVersao,
  compararVersoes,
  hoje,
  normalizarVersao,
  notasNaoPublicadas,
  prepararChangelog,
  ramoDeRelease,
  trocarVersaoPackageJson,
} from './publicar-lib.mjs';

/**
 * Prepara e envia uma versão nova da toolkit, em duas fases, porque o `main`
 * só aceita alterações por PR aprovado (ruleset da organização `evolium-ao`):
 *
 *   1. npm run publicar -- --version v0.4.0 [--dry-run] [--yes]
 *      Prepara o PR de release:
 *        A. validações: versão vX.Y.Z maior que a actual, tag e ramo
 *           release/vX.Y.Z livres (local e origin), ramo main, working tree
 *           limpa, não atrás do origin/main, "[Não publicado]" com conteúdo;
 *        —  resumo e confirmação, salvo --yes; só daqui em diante se altera
 *           algum ficheiro;
 *        B. versão em projects/toolkit/package.json e secção no CHANGELOG;
 *        C. a mesma pipeline do .github/workflows/release.yml, já com a versão
 *           nova, e confirmação de que dist/toolkit/package.json a tem;
 *        D. ramo release/vX.Y.Z, commit "chore(release): X.Y.Z", push do ramo
 *           e PR para o main (com `gh`); volta ao main.
 *
 *   Depois de o PR ser aprovado e entrar no main, o workflow
 *   .github/workflows/tag-release.yml cria a tag e arranca o release.yml
 *   sozinho. A fase 2 abaixo é o recurso manual, se esse workflow falhar.
 *
 *   2. npm run publicar -- --version v0.4.0 --tag [--yes]
 *        T. validações: ramo main igual ao origin/main, package.json com a
 *           versão, CHANGELOG com a secção dela, tag livre;
 *        —  confirmação, salvo --yes;
 *        U. tag vX.Y.Z no HEAD do main e push só da tag;
 *        E. se houver `gh`, acompanha o workflow de release (que espera pela
 *           aprovação do environment `release`) até ao fim.
 *
 * O `--` é obrigatório: sem ele o npm toma `--version` para si.
 *
 * Nunca corre `npm publish`: quem publica é o GitHub Actions, por causa da
 * tag (regra inviolável 7). Se algo falhar antes do push, os ficheiros e os
 * ramos voltam ao que eram.
 */

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG = join(raiz, 'projects', 'toolkit', 'package.json');
const PKG_DIST = join(raiz, 'dist', 'toolkit', 'package.json');
const CHANGELOG = join(raiz, 'CHANGELOG.md');
const RAMO = 'main';

const USO = `Uso:
  npm run publicar -- --version vX.Y.Z [--dry-run] [--yes]   1. abre o PR de release
  npm run publicar -- --version vX.Y.Z --tag [--yes]         2. só se a tag automática falhar

  Depois do merge do PR de release, o tag-release.yml cria a tag e arranca o
  release.yml sozinho; só falta aprovar em Actions → Review deployments.

  --version vX.Y.Z  versão nova (também aceite como primeiro argumento)
  --tag             recurso manual: cria e envia a tag vX.Y.Z no main (o PR
                    de release já tem de ter entrado)
  --dry-run         fase 1 sem efeitos: valida, actualiza os ficheiros e corre
                    a pipeline; no fim mostra o diff e repõe tudo
  --yes             não pede confirmação (o resumo é mostrado na mesma)
  --help            esta ajuda

Não esquecer o "--" depois de "npm run publicar".`;

// ------------------------------------------------------------------ utilitários

const cor = (/** @type {number} */ c) => (/** @type {string} */ t) =>
  process.stdout.isTTY ? `\x1b[${c}m${t}\x1b[0m` : t;
const negrito = cor(1);
const verde = cor(32);
const vermelho = cor(31);
const amarelo = cor(33);

class Falha extends Error {}

/**
 * @param {string} msg
 * @returns {never}
 */
function falhar(msg) {
  throw new Falha(msg);
}

/**
 * Corre um comando. No Windows, `npm` é um `.cmd` e só arranca por shell; os
 * argumentos passados assim são simples (nomes de scripts), sem espaços.
 *
 * @param {string} cmd
 * @param {string[]} args
 * @param {{ capturar?: boolean, permitirFalha?: boolean }} [opcoes]
 */
function correr(cmd, args, { capturar = false, permitirFalha = false } = {}) {
  const r = spawnSync(cmd, args, {
    cwd: raiz,
    // stdin nunca é do filho: nenhum passo da pipeline pode ficar à espera de
    // teclas (modo watch, prompts). A única pergunta é a do próprio script.
    stdio: capturar ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'inherit', 'inherit'],
    encoding: 'utf8',
    shell: process.platform === 'win32' && cmd === 'npm',
  });
  if (r.error) falhar(`não foi possível correr "${cmd}": ${r.error.message}`);
  if (r.status !== 0 && !permitirFalha) {
    const detalhe = capturar ? `\n${(r.stderr || r.stdout || '').trim()}` : '';
    falhar(`"${[cmd, ...args].join(' ')}" terminou com código ${r.status}.${detalhe}`);
  }
  return { ok: r.status === 0, saida: (r.stdout ?? '').trim() };
}

const git = (/** @type {string[]} */ ...args) => correr('git', args, { capturar: true }).saida;
const headActual = () => git('rev-parse', 'HEAD');

/** @param {string} titulo */
function passo(titulo) {
  console.log(`\n${negrito(`▶ ${titulo}`)}`);
}

/** @param {string} pergunta */
async function confirmar(pergunta) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const resposta = await rl.question(`${pergunta} [s/N] `);
    return /^s(im)?$/i.test(resposta.trim());
  } finally {
    rl.close();
  }
}

// --------------------------------------------------------------------- argumentos

/** @param {string[]} argv */
function lerArgumentos(argv) {
  const opcoes = {
    versao: /** @type {string | undefined} */ (undefined),
    dryRun: false,
    sim: false,
    tag: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      console.log(USO);
      process.exit(0);
    } else if (a === '--dry-run') opcoes.dryRun = true;
    else if (a === '--tag') opcoes.tag = true;
    else if (a === '--yes' || a === '-y') opcoes.sim = true;
    else if (a === '--version') opcoes.versao = argv[++i];
    else if (a.startsWith('--version=')) opcoes.versao = a.slice('--version='.length);
    else if (!a.startsWith('-') && !opcoes.versao) opcoes.versao = a;
    else falhar(`argumento desconhecido: ${a}\n\n${USO}`);
  }
  if (!opcoes.versao) falhar(`falta a versão.\n\n${USO}`);
  if (opcoes.tag && opcoes.dryRun) {
    falhar('--dry-run é só da fase 1; a fase --tag não tem simulação (só cria e envia a tag).');
  }
  try {
    return { ...opcoes, versao: normalizarVersao(opcoes.versao) };
  } catch (e) {
    return falhar(/** @type {Error} */ (e).message);
  }
}

// ------------------------------------------------------------------------ passos

/**
 * A. Tudo o que se verifica sem alterar nada. Devolve o CHANGELOG já
 * transformado (falha aqui se a secção "[Não publicado]" estiver vazia).
 *
 * @param {string} versao
 */
/**
 * Comum às duas fases: no main, sem alterações, actualizado com o origin, e
 * com a tag livre.
 *
 * @param {string} versao
 * @param {{ exigirIgualAoOrigin: boolean }} opcoes
 */
function validarRepositorio(versao, { exigirIgualAoOrigin }) {
  const tag = `v${versao}`;

  const ramo = git('rev-parse', '--abbrev-ref', 'HEAD');
  if (ramo !== RAMO) falhar(`estás no ramo "${ramo}"; publica-se a partir de "${RAMO}".`);

  const sujos = git('status', '--porcelain');
  if (sujos) {
    falhar(`há alterações por commitar. Fazer commit ou stash primeiro:\n${sujos}`);
  }

  console.log('  a actualizar o origin…');
  git('fetch', '--quiet', '--tags', 'origin', RAMO);
  const atras = Number(git('rev-list', '--count', `HEAD..origin/${RAMO}`));
  if (atras > 0) {
    falhar(`o ${RAMO} está ${atras} commit(s) atrás do origin/${RAMO}. Fazer "git pull" primeiro.`);
  }
  if (exigirIgualAoOrigin) {
    // A tag tem de apontar para um commit que já está no origin/main (o que
    // entrou pelo PR), nunca para um commit só local.
    const afrente = Number(git('rev-list', '--count', `origin/${RAMO}..HEAD`));
    if (afrente > 0) {
      falhar(
        `o ${RAMO} local tem ${afrente} commit(s) que não estão no origin/${RAMO}. ` +
          'O main só muda por PR: tirar esses commits do main local primeiro.',
      );
    }
  }

  if (
    correr('git', ['rev-parse', '-q', '--verify', `refs/tags/${tag}`], {
      capturar: true,
      permitirFalha: true,
    }).ok
  ) {
    falhar(`a tag ${tag} já existe localmente.`);
  }
  if (git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`)) {
    falhar(`a tag ${tag} já existe no origin.`);
  }
}

/**
 * A. Fase 1: tudo o que se verifica sem alterar nada. Devolve o CHANGELOG já
 * transformado (falha aqui se a secção "[Não publicado]" estiver vazia).
 *
 * @param {string} versao
 */
function validar(versao) {
  passo('A. Validações');
  const tag = `v${versao}`;
  const ramoRelease = ramoDeRelease(versao);

  const actual = JSON.parse(readFileSync(PKG, 'utf8')).version;
  if (compararVersoes(versao, actual) <= 0) {
    falhar(`a versão ${versao} não é maior do que a actual (${actual}).`);
  }
  console.log(`  versão: ${actual} → ${verde(versao)}`);

  validarRepositorio(versao, { exigirIgualAoOrigin: false });

  if (
    correr('git', ['rev-parse', '-q', '--verify', `refs/heads/${ramoRelease}`], {
      capturar: true,
      permitirFalha: true,
    }).ok
  ) {
    falhar(
      `o ramo ${ramoRelease} já existe localmente ("git branch -D ${ramoRelease}" se for lixo).`,
    );
  }
  if (git('ls-remote', '--heads', 'origin', `refs/heads/${ramoRelease}`)) {
    falhar(`o ramo ${ramoRelease} já existe no origin: há um PR de release desta versão em curso?`);
  }

  const textoChangelog = readFileSync(CHANGELOG, 'utf8');
  let notas, changelog;
  try {
    notas = notasNaoPublicadas(textoChangelog);
    changelog = prepararChangelog(textoChangelog, versao, hoje());
  } catch (e) {
    // Erros de validação da lib, não bugs: mensagem limpa, sem stack trace.
    falhar(e instanceof Error ? e.message : String(e));
  }
  console.log(
    `  ramo ${RAMO}, working tree limpa, tag ${tag} e ramo ${ramoRelease} livres, CHANGELOG com conteúdo.`,
  );
  return { changelog, actual, notas };
}

/**
 * Mostra o que vai acontecer — versão anterior e nova, e as notas — antes de
 * mexer em qualquer ficheiro. Sem `--yes`, só continua com confirmação.
 *
 * @param {{ versao: string, actual: string, notas: string, dryRun: boolean, sim: boolean }} r
 */
async function resumirEConfirmar({ versao, actual, notas, dryRun, sim }) {
  passo('Resumo');
  console.log(`  Versão anterior: ${negrito(actual)}`);
  console.log(`  Versão nova:     ${negrito(verde(versao))}   (tag v${versao})`);
  console.log(`\n  CHANGELOG — ## [${versao}] - ${hoje()}`);
  console.log(notas.replace(/^/gm, '  │ '));
  console.log(
    dryRun
      ? '\n  Dry-run: corre a pipeline e repõe tudo no fim. Nada é enviado.'
      : `\n  A seguir: pipeline completa (alguns minutos), ramo ${ramoDeRelease(versao)} com o commit\n` +
          `  "chore(release): ${versao}", push e PR para o ${RAMO}. Nada é publicado ainda: depois do\n` +
          `  merge do PR, a tag v${versao} é criada sozinha e o release espera pela tua aprovação.`,
  );

  if (dryRun || sim) return;
  if (!process.stdin.isTTY) falhar('sem terminal interactivo para confirmar: usar --yes.');
  if (!(await confirmar(`\nAbrir o PR de release ${actual} → ${versao}?`))) {
    falhar('cancelado. Nada foi alterado.');
  }
}

/**
 * Guarda o conteúdo original para repor em caso de falha (também com Ctrl+C).
 *
 * @param {string[]} ficheiros
 */
function guardarOriginais(ficheiros) {
  const originais = new Map(ficheiros.map((f) => [f, readFileSync(f, 'utf8')]));
  const head = headActual();
  let reposto = false;
  const semEol = (/** @type {string} */ t) => t.replace(/\r\n/g, '\n');
  const repor = () => {
    if (reposto) return;
    reposto = true;
    // Se alguém fez commit enquanto o script corria, os ficheiros já não são
    // só nossos: repô-los desfaria esse commit no working tree, em silêncio.
    if (headActual() !== head) {
      console.error(
        amarelo(
          '\nO HEAD mudou durante a publicação (houve um commit entretanto): ' +
            'package.json e CHANGELOG.md NÃO foram repostos. Confirmar com "git status" e "git log".',
        ),
      );
      return;
    }
    for (const [f, texto] of originais) {
      // Depois de um `git reset` o ficheiro já está certo, mas com o fim de
      // linha do checkout (autocrlf); reescrevê-lo deixaria um "M" fantasma.
      if (semEol(readFileSync(f, 'utf8')) !== semEol(texto)) writeFileSync(f, texto);
    }
  };
  const aoInterromper = () => {
    console.error(vermelho('\nInterrompido. Nada foi enviado.'));
    repor();
    process.exit(130);
  };
  process.once('SIGINT', aoInterromper);
  return {
    repor,
    /** Antes de fazer commit: o repositório continua como o deixámos? */
    confirmarIntacto: () => {
      if (headActual() !== head) {
        falhar(
          'o HEAD mudou durante a publicação (houve um commit entretanto). ' +
            'Nada foi enviado. Ver docs/contributing.md, "Se a publicação parar a meio".',
        );
      }
      const alheios = git('status', '--porcelain')
        .split('\n')
        .filter(Boolean)
        .filter((l) => !/ (projects\/toolkit\/package\.json|CHANGELOG\.md)$/.test(l));
      if (alheios.length) {
        falhar(`apareceram outras alterações durante a publicação:\n${alheios.join('\n')}`);
      }
    },
    /** Depois do commit, já não há nada a repor. */
    largar: () => process.off('SIGINT', aoInterromper),
  };
}

/**
 * B. Escreve a versão e o CHANGELOG.
 *
 * @param {string} versao
 * @param {string} changelog
 */
function prepararFicheiros(versao, changelog) {
  passo('B. Versão e CHANGELOG');
  writeFileSync(PKG, trocarVersaoPackageJson(readFileSync(PKG, 'utf8'), versao));
  writeFileSync(CHANGELOG, changelog);
  console.log(`  projects/toolkit/package.json → ${versao}`);
  console.log(`  CHANGELOG.md: "${NAO_PUBLICADO}" → "## [${versao}] - ${hoje()}"`);
}

/** @param {string} versao */
function correrPipeline(versao) {
  passo('C. Pipeline (a mesma do release.yml)');
  for (const [cmd, args] of PIPELINE) {
    const nome = [cmd, ...args].join(' ');
    console.log(`\n${amarelo(`$ ${nome}`)}`);
    const inicio = Date.now();
    correr(cmd, /** @type {string[]} */ (args));
    console.log(verde(`✔ ${nome} (${Math.round((Date.now() - inicio) / 1000)}s)`));
  }
  const noDist = JSON.parse(readFileSync(PKG_DIST, 'utf8')).version;
  if (noDist !== versao) {
    falhar(`dist/toolkit/package.json tem a versão ${noDist}, e não ${versao}.`);
  }
  console.log(verde(`✔ dist/toolkit/package.json tem a versão ${versao}`));
}

const temGh = () => correr('gh', ['--version'], { capturar: true, permitirFalha: true }).ok;

/**
 * D. Fase 1: ramo release/vX.Y.Z com o commit da versão, push e PR. No fim
 * volta ao main, que fica exactamente como estava.
 *
 * @param {string} versao
 * @param {string} notas
 */
function abrirPR(versao, notas) {
  passo('D. Ramo, commit, push e PR');
  const ramo = ramoDeRelease(versao);
  // Leva as alterações da versão (package.json e CHANGELOG) para o ramo novo.
  git('switch', '--quiet', '-c', ramo);
  git('add', 'projects/toolkit/package.json', 'CHANGELOG.md');
  git('commit', '--quiet', '-m', `chore(release): ${versao}`);
  console.log(`  ramo ${ramo} com o commit "chore(release): ${versao}".`);

  const push = correr('git', ['push', '--set-upstream', 'origin', ramo], { permitirFalha: true });
  if (!push.ok) {
    // Desfaz só o que este script criou: o main volta a ter os ficheiros de
    // antes (a working tree estava limpa no início) e o ramo desaparece.
    git('switch', '--quiet', RAMO);
    git('branch', '-D', ramo);
    falhar(`o push do ramo ${ramo} falhou; o ramo local foi apagado. Nada foi enviado.`);
  }
  console.log(verde(`✔ ${ramo} enviado para o origin.`));

  const titulo = `chore(release): ${versao}`;
  const corpo =
    `Release ${versao}. Depois do merge, o workflow **Tag de release** cria a tag ` +
    `\`v${versao}\` e arranca o **Release**, que espera pela aprovação do environment ` +
    '`release` (Actions → Release → Review deployments) e publica no npm.\n\n' +
    'Se a tag não aparecer, criá-la à mão no `main` actualizado:\n\n' +
    '```bash\n' +
    `npm run publicar -- --version v${versao} --tag\n` +
    '```\n\n' +
    `## CHANGELOG\n\n${notas}\n`;
  const manual = `https://github.com/evolium-ao/evolium-toolkit/compare/${RAMO}...${ramo}?expand=1`;
  if (temGh()) {
    const pr = correr(
      'gh',
      ['pr', 'create', '--base', RAMO, '--head', ramo, '--title', titulo, '--body', corpo],
      { capturar: true, permitirFalha: true },
    );
    if (pr.ok) console.log(verde(`✔ PR aberto: ${pr.saida}`));
    else console.log(amarelo(`  o "gh pr create" falhou; abre o PR à mão: ${manual}`));
  } else {
    console.log(`  "gh" não está instalado; abre o PR à mão: ${manual}`);
  }

  git('switch', '--quiet', RAMO);
  console.log(
    `\n${negrito('Próximo:')} pedir a aprovação do PR e fazer merge. A tag v${versao} é criada\n` +
      '  sozinha (workflow "Tag de release"); depois aprova a publicação em\n' +
      '  Actions → Release → Review deployments → "release".\n' +
      `  Se a tag não aparecer: git pull && npm run publicar -- --version v${versao} --tag`,
  );
}

/**
 * T. Fase 2: o PR de release já entrou no main?
 *
 * @param {string} versao
 */
function validarTag(versao) {
  passo('T. Validações (fase 2: tag)');
  validarRepositorio(versao, { exigirIgualAoOrigin: true });

  const actual = JSON.parse(readFileSync(PKG, 'utf8')).version;
  if (actual !== versao) {
    falhar(
      `projects/toolkit/package.json tem a versão ${actual}, e não ${versao}. ` +
        `O PR de release (${ramoDeRelease(versao)}) já entrou no ${RAMO}? Depois do merge: "git pull".`,
    );
  }
  if (!changelogTemVersao(readFileSync(CHANGELOG, 'utf8'), versao)) {
    falhar(`o CHANGELOG.md não tem a secção "## [${versao}]".`);
  }
  console.log(
    `  ${RAMO} igual ao origin/${RAMO}, package.json e CHANGELOG em ${versao}, tag v${versao} livre.`,
  );
}

/**
 * U. Fase 2: tag no HEAD do main e push só da tag (o main não muda).
 *
 * @param {string} versao
 * @param {boolean} sim
 */
async function enviarTag(versao, sim) {
  const tag = `v${versao}`;
  passo('Resumo');
  console.log(`  Tag ${negrito(verde(tag))} em ${git('log', '-1', '--format=%h %s')}`);
  console.log(
    '  A seguir: push da tag; o release.yml corre a pipeline, espera pela aprovação do\n' +
      '  environment "release" (Actions → Review deployments) e publica no npm.',
  );
  if (!sim) {
    if (!process.stdin.isTTY) falhar('sem terminal interactivo para confirmar: usar --yes.');
    if (!(await confirmar(`\nCriar e enviar ${tag}?`))) falhar('cancelado. Nada foi alterado.');
  }

  passo('U. Tag e push');
  git('tag', tag);
  const push = correr('git', ['push', 'origin', `refs/tags/${tag}`], { permitirFalha: true });
  if (!push.ok) {
    git('tag', '-d', tag);
    falhar(`o push da tag ${tag} falhou; a tag local foi apagada. Nada foi enviado.`);
  }
  console.log(verde(`✔ ${tag} enviada para o origin.`));
}

/** @param {string} versao */
async function acompanhar(versao) {
  passo('E. Workflow de release');
  const tag = `v${versao}`;
  if (!temGh()) {
    console.log(
      '  "gh" não está instalado: acompanha em https://github.com/evolium-ao/evolium-toolkit/actions',
    );
    return;
  }
  // O run demora uns segundos a aparecer depois do push da tag.
  let id = '';
  for (let i = 0; i < 12 && !id; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    id = correr(
      'gh',
      [
        'run',
        'list',
        '--workflow',
        'release.yml',
        '--branch',
        tag,
        '--limit',
        '1',
        '--json',
        'databaseId',
        '-q',
        '.[0].databaseId',
      ],
      { capturar: true, permitirFalha: true },
    ).saida;
  }
  if (!id) {
    console.log(
      amarelo(
        '  o workflow ainda não apareceu; confirma com "gh run list --workflow release.yml".',
      ),
    );
    return;
  }
  console.log(
    amarelo(
      `  run ${id}: aprova a publicação em Actions → (este run) → Review deployments → "release".`,
    ),
  );
  const r = correr('gh', ['run', 'watch', id, '--exit-status'], { permitirFalha: true });
  if (!r.ok) {
    falhar(
      `o workflow de release falhou (run ${id}). A tag já está no origin, mas nada foi publicado: ` +
        `ver "gh run view ${id} --log-failed".`,
    );
  }
  console.log(
    verde(
      `✔ @evolium-kit/toolkit@${versao} publicado no npm (https://www.npmjs.com/package/@evolium-kit/toolkit).`,
    ),
  );
  console.log(`\nNo projecto consumidor: npm install @evolium-kit/toolkit@${versao}`);
}

// -------------------------------------------------------------------------- main

async function main() {
  const { versao, dryRun, sim, tag } = lerArgumentos(process.argv.slice(2));

  if (tag) {
    console.log(negrito(`Publicar @evolium-kit/toolkit ${versao} — fase 2: tag`));
    validarTag(versao);
    await enviarTag(versao, sim);
    await acompanhar(versao);
    return;
  }

  console.log(
    negrito(
      `Publicar @evolium-kit/toolkit ${versao} — fase 1: PR de release${dryRun ? ' (dry-run)' : ''}`,
    ),
  );
  const { changelog, actual, notas } = validar(versao);
  await resumirEConfirmar({ versao, actual, notas, dryRun, sim });
  const ficheiros = guardarOriginais([PKG, CHANGELOG]);

  try {
    prepararFicheiros(versao, changelog);
    correrPipeline(versao);

    if (dryRun) {
      passo('Dry-run: o que seria enviado');
      correr('git', ['--no-pager', 'diff', '--stat']);
      console.log(
        `\n  ramo ${ramoDeRelease(versao)}, commit "chore(release): ${versao}", push e PR para o ${RAMO}`,
      );
      ficheiros.repor();
      console.log(verde('\n✔ Dry-run terminado: ficheiros repostos, nada enviado.'));
      return;
    }

    ficheiros.confirmarIntacto();
    abrirPR(versao, notas);
    ficheiros.largar();
  } catch (e) {
    ficheiros.repor();
    throw e;
  }
}

main().catch((e) => {
  if (e instanceof Falha) {
    console.error(`\n${vermelho('✖')} ${e.message}`);
    process.exit(1);
  }
  throw e;
});
