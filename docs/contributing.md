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
npm run test:tools         # scripts de tools/ (publicar, gerador do AGENTS.md)
node tools/verify-dist.mjs # o artefacto está completo e publicável?
npx prettier --check .
```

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
`ng add` e `ng build`), mas é o único teste que exercita a toolkit como um
consumidor real a vive. Já apanhou dois bugs que nenhum outro teste via.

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

### Com o comando `publicar` (recomendado): duas fases

O `main` só aceita alterações por **PR aprovado** (ruleset "branch control"
da organização `evolium-ao`: 1 aprovação de uma equipa designada, dada
depois do último push). Por isso a versão nova chega ao `main` por um PR, e
só depois se cria a tag que publica.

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

**Entre as fases:** pedir a aprovação do PR a alguém da equipa designada,
**não fazer mais pushes para o ramo** (anulam a aprovação), fazer merge, e
`git pull` no `main`.

**Fase 2: tag e publicação**

```bash
npm run publicar -- --version v0.4.0 --tag
```

1. **Valida**: ramo `main` **igual** ao `origin/main` (nem atrás nem à
   frente), `package.json` com a versão `X.Y.Z`, CHANGELOG com a secção
   `## [X.Y.Z]`, tag livre.
2. Pede confirmação, cria a tag `vX.Y.Z` no `HEAD` do `main` e envia **só a
   tag** (o `main` não muda).
3. Com o `gh`, acompanha o workflow de release. O workflow **espera pela tua
   aprovação** do environment `release` (Actions → o run → Review
   deployments) antes de publicar.

Se algo falhar antes de um push (ou com Ctrl+C), os ficheiros e os ramos
voltam ao que eram; se o push falhar, o ramo ou a tag locais são apagados. O
comando nunca corre `npm publish`.

| Opção       | Efeito                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------- |
| `--tag`     | fase 2: cria e envia a tag (o PR de release já tem de ter entrado no `main`)             |
| `--dry-run` | só na fase 1: tudo até à pipeline, depois mostra o diff e repõe os ficheiros; nada é enviado |
| `--yes`     | não pede confirmação (o resumo é mostrado na mesma)                                      |
| `--help`    | ajuda                                                                                    |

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

### Depois do push da tag

O workflow `.github/workflows/release.yml` confirma que a tag corresponde à
versão do pacote, corre `test:lib`, `test:schematics` e `verify-install.mjs`,
e só então publica no **npm público** (`npm publish --provenance --access
public`). Se algum destes passos falhar, nada é publicado.

### Credenciais de publicação (npm)

- O pacote vive no scope `@evolium-kit` do npmjs.com (organização
  `evolium-kit`). Quem instala não precisa de nada; só o CI publica.
- **Hoje:** o `release.yml` autentica-se com o secret **`NPM_TOKEN`** (granular
  access token do npm, só com escrita em `@evolium-kit`), guardado no
  environment `release` do repositório `evolium-ao/evolium-toolkit`.
- **`--provenance`** exige `id-token: write` no job e que o `repository.url`
  do `package.json` seja exactamente `git+https://github.com/evolium-ao/evolium-toolkit.git`.
  O `verify-dist.mjs` confirma-o; se o repositório mudar outra vez de dono, o
  publish falha com 422 até o corrigires.
- **Objectivo: nenhum token a renovar.** O `NPM_TOKEN` (criado em 2026-12-03,
  **expira em 2026-12-10**) serve só para o primeiro release, porque o npm só
  aceita um *Trusted Publisher* num pacote que já existe. Depois do primeiro
  release:
  1. npmjs.com → pacote `@evolium-kit/toolkit` → **Settings → Trusted
     Publisher → GitHub Actions**: dono `evolium-ao`, repositório
     `evolium-toolkit`, workflow `release.yml`, environment `release`.
  2. Na mesma página, em **Publishing access**, escolher "Require two-factor
     authentication and disallow tokens". A partir daí, só o OIDC publica.
  3. No `release.yml`, apagar as linhas `NODE_AUTH_TOKEN` dos dois steps de
     publish; apagar o secret `NPM_TOKEN` do environment e revogar o token
     no npmjs.com.

  O workflow já tem o que o OIDC precisa (`id-token: write` e o step que
  instala o npm 11.5.1+, porque o Node 20 traz o npm 10). Com o Trusted
  Publisher configurado, o npm usa o OIDC e ignora o token. A provenance
  passa a ser automática.

Para testar o resultado sem publicar nada, corre o workflow manualmente pela
aba **Actions** do GitHub, com a opção `dryRun` activa — faz tudo, incluindo
`npm publish --dry-run`, sem tocar no registry. Não valida o `NPM_TOKEN`: um
token errado ou expirado só aparece no publish real (401/403).

## Estrutura do repositório

```
projects/toolkit/    a library publicada — o que interessa ao consumidor final
  core/ theme/ components/ layouts/ pages/ services/
  schematics/         ng add e os geradores
  styles/             folhas de CSS importáveis
src/                  o playground — nunca publicado, sempre exercitado
tools/                verify-dist.mjs, verify-install.mjs, copy-schematic-assets.mjs
docs/                 este documento e os outros guias conceptuais
.github/workflows/    ci.yml (em cada PR) e release.yml (em cada tag)
```

## Ver também

- [`architecture.md`](architecture.md) — o porquê por trás das regras acima
- [`theming.md`](theming.md) · [`plugins.md`](plugins.md) — os dois modelos
  mais fáceis de quebrar sem dar por isso
