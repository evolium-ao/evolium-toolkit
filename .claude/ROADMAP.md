# Roadmap

O que está feito, o que falta, e a ordem sugerida. Actualizar sempre que uma
fase muda de estado — este ficheiro serve para não repetir trabalho já feito
nem esquecer o que falta.

_Última actualização: 2026-12-17, sobre a versão **0.5.0** (entry point **`/seo`** e CLI `evo-seo`; release no PR #7), mais melhorias ao `/seo` e o passo 1 do plano de segurança OWASP, ambos por publicar. A **0.4.0** foi a primeira publicada no **npm público**._

## Feito

| #   | Fase                  | Entregue                                                                                                                                                                                                                                                         |
| --- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Fundação do workspace | 8 entry points (`core`, `theme`, `components`, `layouts`, `pages`, `services`, `crud`, `seo`), `ng build toolkit` compila todos                                                                                                                                  |
| 1   | `/core` + `/theme`    | `EvoThemeStore`, cascata de 4 níveis, persistência (memória/localStorage/HTTP), exportador                                                                                                                                                                       |
| 2   | `/components`         | 20 componentes — ver a lista abaixo (os 5 últimos — checkbox, radio, tooltip, date-picker, toast — publicados na 0.4.0)                                                                                                                                          |
| 3   | Theme Studio          | 3 painéis, pesquisa, escopo Global/Variante, imune ao próprio tema; categoria **Navegação** acrescentada na 0.3.6                                                                                                                                                |
| 4   | `/services`           | kernel de plugins, `authPlugin()`, guards, `sharedInterceptors`                                                                                                                                                                                                  |
| 5   | `/layouts` + `/pages` | `EvoAuthShell`/`EvoDashboardShell`/`EvoBlankShell`, páginas de auth, `EvoNotFoundPage`, `evoAuthRoutes()`                                                                                                                                                        |
| 6   | Schematics            | `ng add` + geradores `page`/`layout`/`ui-component`/`resource-plugin`                                                                                                                                                                                            |
| 7   | CI/CD                 | `ci.yml`, `release.yml` (npm, OIDC), `tag-release.yml` (tag automática no merge de `release/v*`), `verify-dist.mjs`, `verify-install.mjs`; skill `/publicar` com `tools/publicar.mjs`                                                                            |
| 9   | Documentação          | READMEs por módulo, `docs/`, `INSTALL.md`, este `.claude/`, índice de componentes                                                                                                                                                                                |
| 10  | `/crud`               | CRUD sobre TanStack Query (peer opcional): `crudPlugin()`, `injectCrudResource/Controller/Page/Form`, hooks prontos (toasts, soft-delete, invalidate)                                                                                                            |
| 11  | Migração de recursos  | Skills `/migrar-recurso` e `/criar-recurso` + registo em `projects/toolkit/RESOURCE-MIGRATE.md`; geradores `npm run new:component/layout/page/plugin`                                                                                                            |
| 12  | `AGENTS.md` do pacote | Gerador `tools/generate-agents-md.mjs` (`npm run gen:agents`, corre no `build:lib`) — ver `docs/ai-context.md`                                                                                                                                                   |
| 13  | SEO (`/seo`)          | `provideEvoSeo(seoConfig)` + `EvoSeo` (meta, Open Graph/Twitter, canónico, JSON-LD, no browser e no SSR); `ng add` pergunta se o projecto é público (omissão: não → `noindex`); CLI `evo-seo` no `prebuild` (robots, sitemap, verificação, 0 tokens) — **0.5.0** |

**Componentes (20):** `EvoButton`, `EvoInput`, `EvoField` (form-field),
`EvoCard`, `EvoBadge`, `EvoSwitch`, `EvoCheckbox`, `EvoRadio`
(`evo-radio-group` + `evo-radio`), `EvoTextField` (com `mask`), `EvoSelect`,
`EvoDatePicker`, `EvoModal` (+ `EvoModalService`), `EvoDataTable`,
`EvoPagination`, `EvoDrawer` (+ `EvoDrawerService`), `EvoMenu`, `EvoTabs`,
`EvoProgressBar`, `EvoTooltip`, `EvoToast` (`EvoToastService`).

Testes: **676** na library (`test:lib`, 37 ficheiros) + **48** nos schematics
(3 ficheiros) + **53** nas ferramentas (`test:tools`, 3 ficheiros, inclui o
`evo-seo`), verificados em 2026-12-17.

**Publicado:** `0.1.0` (2026-09-23), `0.1.1` (2026-09-24, correcção do
`ng add`/Theme Studio — ver `.claude/PROJECT_OVERVIEW.md`, bug #10), depois
`0.3.2` (2026-10-16, data-table/pagination), `0.3.3` (drawer), `0.3.4` (menu +
autocomplete no text-field), `0.3.5` (tabs) e `0.3.6` (2026-11-03, progress-bar).
Todas estas versões estão no GitHub Packages, com token. **`0.4.0`
(2026-12-07): primeira no npm público** (`npm view @evolium-kit/toolkit`),
com provenance. Detalhe em `CHANGELOG.md`.

## Em curso: passagem para o npm público (decidida em 2026-12-03)

Objectivo: qualquer pessoa instala `@evolium-kit/toolkit` sem token nem `.npmrc`.

- [x] Organização `evolium-kit` no npmjs.com; secret `NPM_TOKEN` no environment `release`
- [x] Licença Apache-2.0 (`LICENSE` na raiz e no pacote)
- [x] `publishConfig` → `registry.npmjs.org` + `access: public`; `repository.url` → `evolium-ao/evolium-toolkit`
- [x] `release.yml` publica no npm com `--provenance`; `verify-dist.mjs` confirma registry, acesso, repositório e `LICENSE`
- [x] `INSTALL.md` sem token, com o guia de migração para quem vinha do GitHub Packages
- [x] Tudo isto no `main` (PR #1, 2026-12-04); simulação do `release.yml` passou
- [x] `/publicar` em duas fases (PR de release → `--tag`), porque o `main` passou a só aceitar PRs aprovados (ruleset da organização)
- [x] Primeiro release no npm: **0.4.0, 2026-12-07** (PR #3 + `--tag`; publicado com o `NPM_TOKEN` temporário)
- [x] Tag automática: `tag-release.yml` cria a tag no merge de um PR `release/vX.Y.Z` e arranca o `release.yml`; o `--tag` passa a recurso manual. **Por exercitar** no release da 0.5.0 (PR #7)
- [ ] Configurar o Trusted Publisher no npmjs.com **antes** do merge do PR que tira o `NODE_AUTH_TOKEN` do `release.yml`; depois apagar o secret `NPM_TOKEN` e revogar o token
- [ ] Validar `ng add` sem token numa máquina limpa e fechar o bug 🟢 do `KNOWN-BUGS.md`
- [ ] Migrar os projectos consumidores (apagar `@evolium-kit:registry` do `.npmrc`, regenerar o lockfile)
- [ ] Depois de 1 ou 2 releases, marcar como deprecated ou apagar as versões do GitHub Packages

## Em curso: segurança OWASP Top 10:2025 (decidida em 2026-12-17)

Objectivo: uma app construída com a toolkit é segura por omissão, **seja qual for o
backend**. A mesma API pode servir web e mobile, por isso o modo "tokens no corpo" tem
de ser suportado e endurecido, e não só o cookie `HttpOnly`. Decisões: lógica de sessão,
pedidos e permissões em `/services`; entry point novo `/security` (só depende de `/core`)
apenas com `provideEvoSecurity()`, CSP, Trusted Types e XSRF; `ErrorHandler` com toast e
página 500 em `/pages`; as verificações **só avisam**, nunca falham o build. O BFF
(servidor SSR a converter tokens em cookie `HttpOnly`) fica de fora por agora.

- [x] **Passo 1** (2026-12-17, por publicar): Bearer só para origens de confiança
      (`trustedOrigins`), renovação single-flight, `Secure` no `cookieStorage()` do
      navegador, `safeReturnUrl()` e `?returnUrl=` seguido pela `EvoLoginPage`
- [ ] Passo 2: estratégias de sessão `cookie` (HttpOnly + `withCredentials` + XSRF) e
      `token` (refresh token em memória por omissão; `sessionStorage` opcional; aviso
      com `localStorage`); distinguir 401 de falha de rede no refresh; logout por
      inactividade sincronizado entre abas
- [ ] Passo 3: entry point `/security` — CSP com nonce, Trusted Types, interceptor XSRF
      para origens permitidas (o do Angular só cobre a mesma origem); pergunta no `ng add`
- [ ] Passo 4: `ErrorHandler` global com `EvoToast` e página 500 (status certo no SSR) em `/pages`
- [ ] Passo 5: CLI `evo-security check` no `prebuild` (só avisos), `docs/security.md`,
      regras no `AGENTS.md` gerado; `evoPermissionGuard`/`*evoCan`; SSRF no `endpoint()`;
      eventos de segurança genéricos no kernel

## Em falta

### Fase 8 — Agentes Claude Code + MCP do GitHub

Planeada, nunca implementada (foi propositadamente adiada a pedido do
utilizador para priorizar a documentação). Parte do objectivo já foi coberta
de outra forma: existem as skills `/migrar-recurso`, `/criar-recurso` e
`/publicar` em `.claude/skills/`, e o `AGENTS.md` gerado para o pacote. O que
continua por fazer:

- `.claude/agents/*.md` especializados: `evo-component-builder`,
  `evo-resource-plugin`, `evo-page-builder`, `evo-release` — **a decidir se
  ainda fazem falta**, dado que as skills acima cobrem o fluxo
- `.claude/skills/evo-plugin-kernel/` com a referência do kernel
- `.mcp.json` a apontar para o servidor MCP do GitHub
  (`github/github-mcp-server`, variante remota
  `https://api.githubcopilot.com/mcp/`) — o ficheiro não existe

### Lacunas conhecidas no `ng add`

Dois passos que hoje são manuais e deveriam ser automáticos:

- `withComponentInputBinding()` não é injectado no `provideRouter`
- A rota `provideEvoThemeStudio()` não é registada automaticamente

Ambos estão documentados como passos manuais no `INSTALL.md` (passos 7 e 8) e
avisados na consola do `ng add`. Ver `.claude/KNOWN-BUGS.md` (que também tem o
falso positivo do `temSimbolo()` e a limitação do GitHub Packages, que se
resolve com a passagem para o npm público).

### Componentes ainda não construídos

A base de UI usa `@angular/cdk` (Overlay, A11y, Portal, Dialog, Menu, Table).
Já existem os componentes sobre o CDK: `EvoModal`/`EvoDrawer` (`Dialog`),
`EvoMenu` (`CdkMenu`), `EvoDataTable` (`CdkTable`), `EvoTabs` (`FocusKeyManager`),
`EvoSelect`, `EvoTooltip`, `EvoDatePicker` e `EvoToast` (overlay). Com `EvoCheckbox`,
`EvoRadio` e `EvoDatePicker` os formulários básicos estão completos, excepto o texto de
várias linhas; não há nenhum componente planeado por construir. Candidatos a discutir
com o utilizador: `EvoTextarea` (a maior lacuna dos formulários), intervalo de datas
(`EvoDateRangePicker`, deixado de fora do date-picker), `EvoPopover`, `EvoAccordion`,
`EvoSkeleton`, `EvoAvatar`.

Por migrar (de `src/app/*-models/`, ver `projects/toolkit/RESOURCE-MIGRATE.md`):

- `component-models/input-field/whapper-auth-background/` — fundo de login
  animado, provavelmente pertence a `layouts/`
- `service-models/Validacao.service.ts` — plugin utilitário `validation`
  (validadores puros + mensagens configuráveis)

Cada um usa `npm run new:component -- <nome>` como ponto de partida (o
`ng g @evolium-kit/toolkit:ui-component` só resolve em projectos consumidores)
— ver `projects/toolkit/components/README.md`.

### Verificações visuais por fazer

- `EvoDashboardShell` em viewport estreito (ver `.claude/KNOWN-BUGS.md`)
- `assertRouteReachable()` contra uma rota `**` real
- Nos componentes recentes ficou sempre registado "não exercitado": RTL,
  leitor de ecrã real e ecrã táctil real (ver as notas por recurso em
  `RESOURCE-MIGRATE.md`)

### Ligação a um backend real

Todo o desenvolvimento até agora corre contra `demo-api.interceptor.ts`, um
mock em `src/app/`. Não existe nenhuma API real a implementar
`/auth/login`, `/auth/refresh`, etc. — ver `.claude/MISSING-INFO.md`.

## Não planeado (fora de âmbito, a menos que alguém peça)

- Suporte a i18n dentro dos componentes da toolkit (as páginas já aceitam
  `copy` por input, e vários componentes têm `provideEvo<X>Messages()`)
- Testes E2E (Playwright/Cypress) — o `verify-install.mjs` cobre o caminho
  mais crítico (instalação real), mas não interacção de UI ponta a ponta
- Versão React/Vue da toolkit — é explicitamente só para Angular

## Ordem sugerida para o próximo trabalho

1. ~~Publicar a v0.1.0~~ — feito; ~~corrigir o registo do Theme Studio no
   `ng add`~~ — feito em 0.1.1
2. ~~`EvoDialog`~~ — feito como `EvoModal`/`EvoDrawer`; ~~`EvoTabs`~~ — feito
3. Corrigir os passos manuais/frágeis do `ng add`: `withComponentInputBinding()`
   e o falso positivo do `temSimbolo()` (ver `.claude/KNOWN-BUGS.md`)
4. ~~`EvoCheckbox`, `EvoRadio`, `EvoTooltip`, `EvoToast`~~ — feito (por publicar: `/publicar`);
   confirmar o anel de foco do `EvoSwitch` e do `EvoButton` (ver `.claude/KNOWN-BUGS.md`)
5. Migrar `Validacao.service.ts` e decidir o destino do `whapper-auth-background`
6. Decidir se a Fase 8 (agentes + MCP) ainda avança, com o utilizador
7. ~~Publicar o `/seo`~~ — feito na 0.5.0. **Por publicar** (2026-12-10, `[Não publicado]`
   no `CHANGELOG.md`): `site.url: "auto"` + `SITE_URL`, `injectEvoNotFound()`, `source`
   para o sitemap, avisos de `allowedHosts`/`Prerender`/imagens no `evo-seo`,
   `allowedHosts` no `ng add` e a correcção do `set()` no construtor — versão minor.
   Candidatos depois (do TODO do primeiro consumidor, deixados de fora de propósito
   para não sobrecarregar o módulo): imagem de partilha gerada a partir do logótipo e
   conversão de imagens para JPG (precisariam do `sharp`, dependência nativa);
   `evo-seo check --live <url>` (pedir as páginas como o robô do WhatsApp); `map` de
   campos do `source` para o runtime; `og:image:width/height`. Fora do `/seo`, no mesmo
   TODO: `EvoLoginPage` sem link de registo + `authPlugin({ mock: true })`, e os
   componentes `evo-carousel`, `evo-quantity`, `evoInfiniteScroll`. Também:
   migração `ng update` para projectos já instalados e `lastmod` opcional por página
