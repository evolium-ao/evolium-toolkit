# Contribuir para a toolkit

Para quem vai alterar o código da `@evolium-kit/toolkit` em si — acrescentar
um componente, um plugin, uma página — e não só consumi-la num projecto.

Se só precisas de instalar e usar a toolkit, este documento não é para ti; vê
antes [`INSTALL.md`](../INSTALL.md) e
[`getting-started.md`](getting-started.md).

## Preparar o ambiente

```bash
git clone https://github.com/evolium-ao/evolium-toolkit.git
cd evolium-toolkit
npm ci
```

Dois terminais, em paralelo:

```bash
npm run watch:lib   # reconstrói a library sempre que um ficheiro muda
npm start           # serve o playground em http://localhost:4200
```

O `tsconfig.json` aponta `@evolium-kit/toolkit/*` para `dist/toolkit/*` —
por isso é preciso pelo menos um build antes do primeiro `ng serve`, mesmo
com o `watch:lib` já a correr.

> **Depois de alterar a library, reinicia o `ng serve`.** O Vite mantém as
> dependências em cache e não detecta sozinho um `dist/toolkit` reconstruído.
> Isto já causou confusão real durante o desenvolvimento — uma alteração que
> parecia não fazer nada, e afinal só precisava do reinício.

### Rotas do playground

| Rota          | O quê                               |
| ------------- | ----------------------------------- |
| `/`           | playground de componentes e do tema |
| `/auth/login` | página de login da toolkit          |
| `/painel`     | dashboard, atrás do `evoAuthGuard`  |
| `/_evo/theme` | Theme Studio                        |

Credenciais da API de demonstração (mock, sem backend real):
`ana@evolium.ao` / `1234`.

## O playground não é opcional

Uma alteração à toolkit só está terminada depois de exercitada no playground.
Foi lá — não nos testes unitários — que apareceram os bugs mais sérios da
toolkit até agora: um interceptor que não chegava a pedidos de outros
plugins, um `ng add` que falhava só no pacote instalado, folhas de estilo que
não eram importáveis fora do workspace de desenvolvimento. Ver
[`architecture.md`](architecture.md#o-playground-não-é-decorativo) para o
detalhe de cada um.

## Onde cada tipo de contribuição vive

| Queres acrescentar... | Segue o guia                                                       | Gerador (neste repositório)       |
| --------------------- | ------------------------------------------------------------------ | --------------------------------- |
| Um componente de UI   | [`components/README.md`](../projects/toolkit/components/README.md) | `npm run new:component -- <nome>` |
| Um layout/shell       | [`layouts/README.md`](../projects/toolkit/layouts/README.md)       | `npm run new:layout -- <nome>`    |
| Uma página            | [`pages/README.md`](../projects/toolkit/pages/README.md)           | `npm run new:page -- <nome>`      |
| Um plugin de serviço  | [`plugins.md`](plugins.md)                                         | `npm run new:plugin -- <nome>`    |
| Um token de tema      | [`theming.md`](theming.md)                                         | —                                 |

Cada README de módulo tem uma secção **Parte 2** com o checklist exacto.
Usar sempre o gerador em primeiro lugar: os esqueletos já nascem conformes às
regras de CSS, de a11y e de SSR — escrever à mão é mais fácil de fazer mal.

### Geradores internos: `npm run new:*`

Os geradores publicados (`ng g @evolium-kit/toolkit:ui-component`, `:layout`,
`:page`, `:resource-plugin`) são para **projectos consumidores** e não
funcionam tal e qual dentro deste repositório:

- o Angular CLI procura a collection em `node_modules`, onde a toolkit não
  está — o `paths` do `tsconfig.json` só serve ao compilador, não aos
  schematics. Daí o `Collection "@evolium-kit/toolkit" cannot be resolved`;
- escrevem por omissão em `src/app/…`, que aqui é o playground;
- não sabem que o resultado tem de entrar no `public-api.ts` do entry point;
- o `resource-plugin` importa de `@evolium-kit/toolkit/services`, o que dentro
  de `/services` seria o entry point a importar-se a si próprio.

`tools/new.mjs` corre **os mesmos geradores** a partir do `dist` e adapta o
resultado à lib. Os geradores publicados não são alterados — são o contrato
com os consumidores; tudo o que é específico da lib vive no script.

```bash
npm run new:<tipo> -- <nome> --dry-run   # ver o que vai ser criado e registado
npm run new:<tipo> -- <nome> [opções do gerador]
```

| Tipo        | Cria em                            | Regista                                                     | Adapta                                                        | Opções do gerador                                                           |
| ----------- | ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `component` | `components/src/lib/<nome>/`       | `public-api.ts` (o Studio descobre-o pela pasta)            | —                                                             | `--category`, `--variants`, `--skip-tests`                                  |
| `layout`    | `layouts/src/lib/<nome>-shell/`    | `public-api.ts`                                             | —                                                             | `--slots`, `--skip-tests`                                                   |
| `page`      | `pages/src/lib/<nome>/`            | `public-api.ts` (a seguir à última página, antes do Studio) | `XPage` → `EvoXPage`, `app-x` → `evo-x-page`                  | `--layout=blank\|dashboard\|auth`, `--resource`, `--skip-tests`             |
| `plugin`    | `services/src/lib/plugins/<nome>/` | `public-api.ts`, no bloco "Plugins built-in"                | imports relativos ao kernel; nomes públicos com prefixo `Evo` | `--depends-on`, `--endpoints=list,get,create,update,remove`, `--skip-tests` |

Regras que o script aplica, e porquê:

- **Nomes em kebab-case, sem sufixo.** `new:layout -- side` gera
  `EvoSideShell`; `side-shell` é recusado para não dar `EvoSideShellShell`.
  O mesmo para `-page`. O nome de um plugin vai no **plural** (`facturas`),
  porque o gerador deriva dele o singular do modelo (`EvoFactura`).
- **`--path` e `--project` são recusados**: o destino é sempre dentro da lib.
- **Os templates são sempre recompilados** antes de gerar, para nunca se gerar
  a partir de um `dist` desactualizado.
- **Imports do próprio entry point passam a relativos.** O script lê as
  declarações `export` do entry point e troca cada
  `import … from '@evolium-kit/toolkit/services'` pelo caminho do ficheiro que
  declara o símbolo (`../../kernel/types`, `../auth/auth.plugin`, …) — também o
  alvo do `declare module`. Não há caminhos do kernel escritos à mão no script.
- **Os nomes públicos de um plugin levam `Evo`**, como os do `auth`
  (`EvoAuth`, `EvoAuthApi`, `EvoSession`): vão todos parar ao mesmo
  `public-api.ts`, e um `toDto` genérico colidiria logo no segundo plugin.
- **Nada no kernel é tocado.** O plugin novo fica registado só no
  `public-api.ts`; quem o usa continua a declará-lo com `withPlugin()`.

No fim, o script corre o prettier nos ficheiros que criou e alterou, e diz o
que falta: implementar, documentar na secção "Usar" do README, exercitar no
playground, e a bateria de verificação abaixo.

## Antes de qualquer commit

```bash
npm run build:lib          # library + schematics + AGENTS.md
npm run test:lib           # componentes, tema, kernel
npm run test:schematics    # geradores, em Node
npm run test:tools         # scripts de tools/ e o CLI evo-seo (publicar, AGENTS.md, SEO)
node tools/verify-dist.mjs # o artefacto está completo e publicável?
npx prettier --check .     # no Windows: --end-of-line auto (ver abaixo)
```

O `prettier --check .` é o primeiro passo do CI (`ci.yml`). Se falhar, os
passos seguintes não correm. No Windows com `core.autocrlf=true`, a árvore de
trabalho fica em CRLF e o Prettier acusa quase todos os ficheiros. Localmente,
usa `npx prettier --check --end-of-line auto .` (e `--write` com a mesma
opção). O índice do git continua em LF, e é esse que o CI verifica. A pasta
gerada `graphify-out/` está no `.prettierignore`.

O `build:lib` termina com `npm run gen:agents`, que gera
`dist/toolkit/AGENTS.md` — o índice da toolkit para os agentes de IA dos
projectos consumidores. Um componente novo entra nele sozinho; para sair bem
descrito, escrever JSDoc na classe e nos `input()`/`model()`/`output()`. Ver
[`ai-context.md`](ai-context.md).

Antes de um PR que mexa em algo estrutural (providers, `exports`, o `ng add`,
qualquer coisa em `tools/`):

```bash
node tools/verify-install.mjs
```

É lento (empacota o pacote a sério, cria um projecto Angular novo, corre
`ng add` e `npm run build`), mas é o único teste que exercita a toolkit como um
consumidor real a vive. Já apanhou dois bugs que nenhum outro teste via. É
`npm run build` e não `ng build` porque só assim corre o `prebuild` com o CLI
`evo-seo` (o `bin` do pacote) — o que prova que o bin chega ao consumidor.

O CLI `evo-seo` vive em `projects/toolkit/bin/` (copiado para o `dist` pelos
`assets` do `ng-package.json`) e corre em Node puro no projecto consumidor: não
pode importar Angular nem a toolkit. As regras de caminho replicam as de
`seo/src/lib/seo-resolve.ts`; se mudarem num lado, mudam no outro. No playground:
`npm run seo` (usa o `seo.config.json` da raiz).

## Regras de código, sem excepção

- **Zoneless.** Nunca `zone.js`, `provideZoneChangeDetection`, `NgZone`.
- **100% standalone.** Zero `NgModule`.
- **Signals primeiro.** `signal`, `computed`, `linkedSignal`. RxJS só onde a
  API do Angular o exige (interceptors HTTP).
- **`ChangeDetectionStrategy.OnPush`** em todos os componentes.
- **`input()` / `output()` / `model()`** — nunca os decoradores
  `@Input`/`@Output`.
- **Control flow novo** (`@if`, `@for`, `@switch`) — nunca `*ngIf`/`*ngFor`.
- **SSR-safe sempre.** Nunca `window`, `document`, `localStorage` fora de
  `isPlatformBrowser(inject(PLATFORM_ID))` ou `afterNextRender()`.
- **As duas regras de ouro do CSS** — ver
  [`theming.md`](theming.md#as-duas-regras-de-ouro-para-quem-escreve-componentes).
- **Dependências só para baixo entre entry points** — ver
  [`architecture.md`](architecture.md#a-regra-que-nunca-se-quebra-dependências-só-para-baixo).

## Publicar uma versão nova

A publicação é feita **apenas** pelo GitHub Actions — nunca `npm publish` a
partir de uma máquina local.

### Com o comando `publicar` (recomendado)

O `main` só aceita alterações por **PR aprovado** (ruleset "branch control"
da organização `evolium-ao`: 1 aprovação de uma equipa designada, dada
depois do último push). Por isso a versão nova chega ao `main` por um PR, e
só depois se cria a tag que publica.

Em resumo, uma versão nova é:

1. `/publicar vX.Y.Z` (ou `npm run publicar -- --version vX.Y.Z`): abre o PR
   de release;
2. aprovação e merge desse PR;
3. **sozinho:** o workflow `tag-release.yml` cria a tag `vX.Y.Z` e arranca o
   `release.yml`;
4. aprovar a publicação em **Actions → Release (vX.Y.Z) → Review
   deployments → release**. O pacote é publicado no npm.

**Antes:** documentar as alterações na secção `## [Não publicado]` do
`CHANGELOG.md`, seguindo Keep a Changelog. Essas notas entram no `main` pelo
PR normal da funcionalidade.

**Fase 1: abrir o PR de release**

```bash
npm run publicar -- --version v0.4.0
```

O `--` é obrigatório: sem ele o npm toma `--version` para si. No Claude Code,
`/publicar v0.4.0` faz o mesmo.

1. **Valida**, sem alterar nada: formato `vX.Y.Z` e maior do que a versão
   actual, tag `vX.Y.Z` e ramo `release/vX.Y.Z` livres (local e `origin`),
   ramo `main`, working tree limpa, `main` não atrás do `origin/main`, e
   `[Não publicado]` com conteúdo.
2. **Mostra a versão anterior e a nova**, e as notas do CHANGELOG, e pede
   confirmação. Só depois disto mexe em ficheiros.
3. Actualiza `projects/toolkit/package.json` e move as notas para
   `## [X.Y.Z] - AAAA-MM-DD`.
4. Corre a **mesma pipeline do `release.yml`** (mais `test:tools`), já com a
   versão nova: `build:lib`, `verify-dist`, `test:lib`, `test:schematics`,
   `verify-install`, e confirma a versão em `dist/toolkit/package.json`.
5. Cria o ramo `release/vX.Y.Z` com o commit `chore(release): X.Y.Z`, envia-o
   e abre o PR para o `main` (com o `gh`; sem ele, mostra o link para o abrir).
   Volta ao `main`, que fica como estava.

**Depois da fase 1:** pedir a aprovação do PR a alguém da equipa designada,
**não fazer mais pushes para o ramo** (anulam a aprovação), e fazer merge.

**Tag automática (`.github/workflows/tag-release.yml`)**

Quando um PR `release/vX.Y.Z` do próprio repositório entra no `main`, este
workflow confirma que o ramo, o `package.json` e o CHANGELOG têm a mesma
versão e que a tag está livre; cria a tag `vX.Y.Z` no commit de merge, envia-a
e arranca o `release.yml` nessa tag com `gh workflow run … -f dryRun=false`.

Arranca-o explicitamente porque uma tag enviada com o `GITHUB_TOKEN` não
dispara outros workflows (a única excepção do GitHub é o `workflow_dispatch`).
O `release.yml` **espera pela tua aprovação** do environment `release`
(Actions → Release → Review deployments) antes de publicar.

**Fase 2 manual (só se a tag automática falhar)**

Por exemplo, se o workflow da tag falhar, ou se um ruleset de tags da
organização recusar a tag criada pelo bot. No `main` actualizado (`git
pull`):

```bash
npm run publicar -- --version v0.4.0 --tag
```

1. **Valida**: ramo `main` **igual** ao `origin/main` (nem atrás nem à
   frente), `package.json` com a versão `X.Y.Z`, CHANGELOG com a secção
   `## [X.Y.Z]`, tag livre.
2. Pede confirmação, cria a tag `vX.Y.Z` no `HEAD` do `main` e envia **só a
   tag** (o `main` não muda). Uma tag enviada por uma pessoa dispara o
   `release.yml` pelo evento `push`.
3. Com o `gh`, acompanha o workflow de release, que espera pela aprovação.
   Se a tua ligação à API do GitHub cair, o comando dá "o workflow de release
   falhou" sem ser verdade: confirma em `gh run view <id>`.

Se algo falhar antes de um push (ou com Ctrl+C), os ficheiros e os ramos
voltam ao que eram; se o push falhar, o ramo ou a tag locais são apagados. O
comando nunca corre `npm publish`.

| Opção       | Efeito                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------- |
| `--tag`     | fase 2 manual: cria e envia a tag (o PR de release já tem de ter entrado no `main`)          |
| `--dry-run` | só na fase 1: tudo até à pipeline, depois mostra o diff e repõe os ficheiros; nada é enviado |
| `--yes`     | não pede confirmação (o resumo é mostrado na mesma)                                          |
| `--help`    | ajuda                                                                                        |

#### Se a publicação parar a meio

- **Interromper sempre com Ctrl+C**, nunca com o `q` de um ecrã de testes. O
  Ctrl+C repõe o `package.json` e o `CHANGELOG.md` e não envia nada.
- **Não fazer commit enquanto o comando corre.** Se o `HEAD` mudar, o comando
  pára antes do commit e **não** repõe os ficheiros, para não desfazer esse
  commit.
- Se a fase 1 parou e ficou um ramo `release/vX.Y.Z` local sem push
  (confirmar com `git branch` e `git ls-remote --heads origin`), voltar ao
  `main`, apagá-lo e correr de novo:

  ```bash
  git switch main
  git checkout -- CHANGELOG.md projects/toolkit/package.json   # só se aparecerem como alterados
  git branch -D release/vX.Y.Z
  npm run publicar -- --version vX.Y.Z
  ```

- Se o ramo já está no `origin` mas o PR não abriu, abri-lo à mão (o comando
  mostra o link). Não correr a fase 1 outra vez: recusa um ramo de release
  que já exista.

### À mão

1. Num ramo `release/vX.Y.Z`: actualizar a versão em
   `projects/toolkit/package.json` e mover as notas do `CHANGELOG.md` para
   `## [X.Y.Z] - AAAA-MM-DD`; commit `chore(release): X.Y.Z`; PR para o `main`.
2. Depois do merge, no `main` actualizado, criar e enviar só a tag:

   ```bash
   git tag v0.4.0
   git push origin v0.4.0
   ```

### O que o `release.yml` faz

Numa tag (pelo `push` de uma pessoa, ou pelo `workflow_dispatch` do
`tag-release.yml`), confirma que a tag corresponde à versão do pacote, corre
`build:lib`, `verify-dist`, `test:lib`, `test:schematics` e
`verify-install.mjs`, espera pela aprovação do environment `release`, e só
então publica no **npm público** (`npm publish --provenance --access public`)
e cria a GitHub Release. Se algum passo falhar, nada é publicado.

Para testar sem publicar, corre-o à mão pela aba **Actions**, com `dryRun`
activo: faz tudo, incluindo `npm publish --dry-run`, sem tocar no registry.
Com `dryRun` activo **nunca** publica, mesmo que seja lançado numa tag.

### Credenciais de publicação (npm): nenhuma

- O pacote vive no scope `@evolium-kit` do npmjs.com (organização
  `evolium-kit`). Quem instala não precisa de nada; só o CI publica.
- **Não há token.** O `release.yml` autentica-se no npm por OIDC (_Trusted
  Publishing_): o npm confia neste repositório, neste workflow e neste
  environment, e nada expira. Configuração no npmjs.com → pacote
  `@evolium-kit/toolkit` → **Settings → Trusted Publisher → GitHub
  Actions**: organização `evolium-ao`, repositório `evolium-toolkit`, workflow
  `release.yml`, environment `release`. Em **Publishing access**: "Require
  two-factor authentication and disallow tokens".
- **Mudar o nome do `release.yml`, do environment ou do dono do repositório
  parte a publicação** (o OIDC deixa de coincidir com o Trusted Publisher) até
  se actualizar a configuração no npmjs.com.
- O OIDC precisa de `id-token: write` no job e do npm 11.5.1+ (o step
  "Actualizar o npm", porque o Node 20 traz o npm 10).
- **Provenance:** exige que o `repository.url` do `package.json` seja
  exactamente `git+https://github.com/evolium-ao/evolium-toolkit.git`. O
  `verify-dist.mjs` confirma-o; se o repositório mudar outra vez de dono, o
  publish falha com 422 até o corrigires.
- Histórico: a 0.4.0 (2026-12-07), primeira versão no npm, foi publicada com
  um token temporário (`NPM_TOKEN`), porque o npm só aceita um Trusted
  Publisher num pacote que já existe.

## Estrutura do repositório

```
projects/toolkit/    a library publicada — o que interessa ao consumidor final
  core/ theme/ components/ layouts/ pages/ services/
  schematics/         ng add e os geradores
  styles/             folhas de CSS importáveis
src/                  o playground — nunca publicado, sempre exercitado
tools/                verify-dist.mjs, verify-install.mjs, copy-schematic-assets.mjs
docs/                 este documento e os outros guias conceptuais
.github/workflows/    ci.yml (em cada PR), tag-release.yml (merge de um PR release/v*)
                      e release.yml (em cada tag)
```

## Ver também

- [`architecture.md`](architecture.md) — o porquê por trás das regras acima
- [`theming.md`](theming.md) · [`plugins.md`](plugins.md) — os dois modelos
  mais fáceis de quebrar sem dar por isso
