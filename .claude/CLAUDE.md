# Evolium Toolkit — roteador

Este ficheiro não explica o projecto — só diz **onde está a explicação** e
quais regras nunca se negoceiam. Se estás a decidir como fazer algo, a
resposta quase de certeza já está escrita num dos documentos abaixo; não
adivinhes, lê primeiro.

## Regras invioláveis

Violar qualquer uma destas parte alguma coisa **sem erro visível** — é por
isso que são invioláveis e não apenas preferências de estilo.

1. **Dependências entre entry points só apontam para baixo:**
   `pages`/`layouts` → `components` → `theme` → `core`, e `services` → `core`.
   Nunca ao contrário — o ng-packagr recusa ciclos, e já aconteceu uma vez
   (ver `docs/architecture.md`).
2. **O kernel de serviços (`services/src/lib/kernel/`) não pode ganhar casos
   especiais.** Se sentires vontade de lá mencionar o nome de um plugin
   concreto, pára — o problema resolve-se do lado do plugin ou falta um
   ponto de extensão genérico (decisão a discutir, não a implementar).
3. **Um componente nunca declara o valor do seu próprio token de camada 3** —
   só o refere no fallback do `var()`. Ver `docs/theming.md`.
4. **`sharedInterceptors`, não `interceptors`, para qualquer coisa que deva
   afectar pedidos de outros plugins** (nomeadamente autenticação). Já houve
   um bug real por causa disto — ver `docs/plugins.md`.
5. **Zoneless, 100% standalone, signals primeiro, `OnPush` sempre,
   `input()`/`output()`/`model()`** — nunca `NgModule`, `zone.js`,
   `@Input`/`@Output` decoradores.
6. **SSR-safe sempre.** Nada de `window`/`document`/`localStorage` fora de
   `isPlatformBrowser()` ou `afterNextRender()`. Nunca ramificar um template
   por esquema de tema (`@if scheme() === 'dark'`) — dá `NG0500`.
7. **A publicação é só pelo GitHub Actions.** Nunca `npm publish` de uma
   máquina local.

## Onde ler, por tarefa

| Vais...                                                                                            | Lê primeiro                                                |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Perceber o estado geral do projecto, antes de mexer em qualquer coisa                              | `.claude/PROJECT_OVERVIEW.md`                              |
| Saber o que já está feito e o que vem a seguir                                                     | `.claude/ROADMAP.md`                                       |
| Ver se um problema que encontraste já é conhecido                                                  | `.claude/KNOWN-BUGS.md`                                    |
| Decidir se precisas de perguntar ao humano antes de continuar                                      | `.claude/MISSING-INFO.md`                                  |
| Instalar a toolkit num projecto consumidor                                                         | `INSTALL.md`                                               |
| Perceber a arquitectura em profundidade (porquê, não só o quê)                                     | `docs/architecture.md`                                     |
| Mexer em tokens, cascata, Theme Studio                                                             | `docs/theming.md`                                          |
| Criar ou estender um plugin de serviço                                                             | `docs/plugins.md`                                          |
| Preparar o ambiente, testar, publicar                                                              | `docs/contributing.md`                                     |
| Acrescentar um componente                                                                          | `projects/toolkit/components/README.md`                    |
| Acrescentar um layout/shell                                                                        | `projects/toolkit/layouts/README.md`                       |
| Acrescentar uma página                                                                             | `projects/toolkit/pages/README.md`                         |
| Mexer em `/core`                                                                                   | `projects/toolkit/core/README.md`                          |
| Mexer em `/theme`                                                                                  | `projects/toolkit/theme/README.md`                         |
| Mexer em `/services`                                                                               | `projects/toolkit/services/README.md`                      |
| Mexer no SEO (`/seo`, CLI `evo-seo`, pergunta do `ng add`)                                         | `projects/toolkit/seo/README.md`                           |
| Migrar um modelo de `src/app/*-models/` para a toolkit                                             | `/migrar-recurso` + `projects/toolkit/RESOURCE-MIGRATE.md` |
| Criar um recurso novo: do zero (com uma biblioteca de referência), de uma documentação, ou migrado | `/criar-recurso` + `projects/toolkit/RESOURCE-MIGRATE.md`  |
| Mexer no `AGENTS.md` do pacote ou no gerador `ai-context`                                          | `docs/ai-context.md`                                       |
| Publicar uma versão nova                                                                           | `/publicar` + `docs/contributing.md`                       |

## Antes de dar por terminada qualquer alteração

```bash
npm run build:lib
npm run test:lib
npm run test:schematics
npm run test:tools
node tools/verify-dist.mjs
```

Se mexeste em providers, `exports`, no `ng add`, ou em qualquer coisa de
`tools/`, corre também `node tools/verify-install.mjs` — é lento, mas é o
único teste que já apanhou bugs que nenhum outro apanhou (ver
`.claude/PROJECT_OVERVIEW.md`, secção "Bugs já resolvidos").

Uma alteração só está terminada depois de exercitada no playground (`src/`),
não só nos testes unitários.

## Documentação sempre actualizada

A documentação é parte da alteração, não um passo posterior: **uma alteração
não está terminada enquanto os ficheiros de documentação afectados não
reflectirem o novo estado**. Actualiza-os no mesmo trabalho (e, se houver
commits, no mesmo commit ou num commit `docs(...)` imediato) — nunca "depois".

| Se a alteração...                                                      | Actualiza                                                                                                                               |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| acrescenta/remove um componente, layout, página, entry point ou plugin | `.claude/PROJECT_OVERVIEW.md` (mapa, listas, contagens) e `.claude/ROADMAP.md` (feito/em falta, testes)                                 |
| conclui, adia ou acrescenta uma fase ou item planeado                  | `.claude/ROADMAP.md` (incluindo "Ordem sugerida" e a data da última actualização)                                                       |
| corrige um bug listado, ou descobre um novo bug por corrigir           | `.claude/KNOWN-BUGS.md` (remover o corrigido) + `.claude/PROJECT_OVERVIEW.md`, "Bugs já resolvidos" (acrescentar com causa e correcção) |
| fica bloqueada por informação que só o humano tem                      | `.claude/MISSING-INFO.md`                                                                                                               |
| migra ou cria um recurso (`/migrar-recurso`, `/criar-recurso`)         | `projects/toolkit/RESOURCE-MIGRATE.md`, o `README.md` do recurso e o índice de componentes                                              |
| muda comportamento, API pública ou tokens                              | o `README.md` do entry point/recurso, `docs/*` relevante e `CHANGELOG.md` (`[Não publicado]`)                                           |
| muda o `ng add`, os schematics, `exports` ou o processo de instalação  | `INSTALL.md` e, se for um passo manual, `.claude/KNOWN-BUGS.md`                                                                         |
| muda `tools/`, scripts do `package.json`, CI ou o processo de release  | `docs/contributing.md`, `.claude/PROJECT_OVERVIEW.md` (tabela de `tools/`) e a skill `/publicar`                                        |
| acrescenta ou remove regras, ficheiros de documentação ou skills       | este ficheiro (`.claude/CLAUDE.md`), incluindo a tabela "Onde ler, por tarefa"                                                          |

Regras:

- **Números e listas têm de bater com a realidade**: contagem de testes
  (`test:lib`, `test:schematics`), lista de componentes, número de entry
  points, versão actual. Se mudaste algum, corrige-o em todos os ficheiros
  onde aparece (procura antes de assumir que é só num).
- **Ao publicar** (`/publicar`), confirma que `.claude/ROADMAP.md` e
  `.claude/PROJECT_OVERVIEW.md` referem a versão que vai sair, e que o
  `CHANGELOG.md` tem a secção da versão.
- **Marca a data** em `.claude/ROADMAP.md` ("Última actualização") sempre que
  o mexeres.
- **Não dupliques**: se a explicação já vive num documento, aponta para ele em
  vez de copiar. Este ficheiro continua a ser só um roteador.
- Se não tens a certeza de que um documento é afectado, **lê-o** antes de
  concluir que não é.
