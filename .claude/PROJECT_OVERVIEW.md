# Mapa do código

O que existe, onde vive, e como os dados fluem entre as peças. Para o
_porquê_ de cada decisão, ver `docs/architecture.md` — este documento é só o
mapa; esse é a justificação.

_Estado em 2026-12-09: versão **0.5.0** (entry point `/seo`, CLI `evo-seo` e pergunta de
SEO no `ng add`), em release (PR #7); a anterior, **0.4.0**, trouxe `EvoCheckbox`, `EvoRadio`,
`EvoTooltip`, `EvoDatePicker` + `mask` no `EvoTextField`, e `EvoToast`. Para o que falta, ver `ROADMAP.md`._

_Publicação: **npm público** desde a 0.4.0, scope `@evolium-kit`, licença Apache-2.0, sem
token para instalar; o CI publica por OIDC (Trusted Publishing), também sem token. O
repositório GitHub é `evolium-ao/evolium-toolkit`. Até à 0.3.6 publicava-se no GitHub Packages._

## O pacote: um workspace, oito entry points

```
@evolium-kit/toolkit
├── /core        tipos, tokens de DI, EvoTokensDirective, EvoComponentMeta
├── /theme       EvoThemeStore, provideEvoTheme(), persistência, exportador
├── /components  20 componentes: EvoButton, EvoInput, EvoField, EvoCard, EvoBadge,
│                EvoSwitch, EvoCheckbox, EvoRadio, EvoTextField (com `mask`), EvoSelect,
│                EvoDatePicker, EvoModal, EvoDrawer, EvoDataTable, EvoPagination,
│                EvoMenu, EvoTabs, EvoProgressBar, EvoTooltip, EvoToast
├── /layouts     EvoAuthShell, EvoDashboardShell, EvoBlankShell
├── /pages       páginas de auth, EvoNotFoundPage, Theme Studio
├── /services    kernel de plugins, authPlugin(), guards
├── /crud        crudPlugin(), injectCrudResource/Controller/Page/Form, hooks
│                (toasts, soft-delete, invalidate) — sobre TanStack Query
└── /seo         provideEvoSeo(), EvoSeo, resolveSeo() — SEO por página a partir
                 do seo.config.json (+ o CLI bin/evo-seo, fora dos entry points)
```

Cada entry point é uma pasta em `projects/toolkit/<nome>/` com o seu próprio
`public-api.ts`. As dependências entre eles só apontam para baixo — ver a
tabela em `docs/architecture.md`. O `/crud` fica acima de `/services` e
`/components` (usa o kernel e os modais); `@tanstack/angular-query-experimental`
é peer **opcional**, só necessário a quem importa este entry point.

```
projects/toolkit/
├── core/src/lib/
│   ├── theme.model.ts          EvoThemeSnapshot, EvoTokenRecord
│   ├── theme.tokens.ts          EVO_THEME_DEFAULTS, EVO_THEME_DEFAULTS_PATCH
│   ├── token-utils.ts           normalizeTokenName, declarations() — sanitização
│   ├── component-meta.ts        EvoComponentMeta, provideEvoComponentMeta()
│   └── evo-tokens.directive.ts  [evoTokens] — override por instância/subárvore
├── theme/src/lib/
│   ├── evo-theme-store.ts       o store, signals, escreve <style id="evo-theme">
│   ├── build-theme-css.ts       função PURA, gera o CSS, valida contra XSS
│   ├── default-theme.ts         paleta flat, contrastes WCAG anotados
│   ├── provide-evo-theme.ts     provideEvoTheme(), withTokens/withVariants/...
│   ├── persistence/             memory | localStorage | http
│   └── export/theme-exporter.ts exporta evolium-theme.css + .json
├── components/src/lib/
│   ├── button/ input/ card/ …   um directório por componente (+ .preview.ts, README.md):
│   │                            badge, button, card, checkbox, data-table, date-picker, drawer,
│   │                            form-field, input, menu, modal, pagination, progress-bar, radio,
│   │                            select, switch, tabs, text-field (+ text-field.mask.ts), toast, tooltip
│   ├── generated/               GERADO (gitignored): registo + READMEs em HTML
│   └── provide-components.ts    provideEvoComponents() — regista no Studio
├── layouts/src/lib/
│   ├── auth-shell/ dashboard-shell/ blank-shell/
├── pages/src/lib/
│   ├── auth/                    login, register, forgot-password, auth-routes.ts
│   ├── not-found/
│   └── theme-studio/            EvoThemeStudioPage, provide-evo-theme-studio.ts
├── services/src/lib/
│   ├── kernel/                  types, registry, bootstrap, provide-evo-services
│   │   └── http/                endpoint(), EvoHttp, evoDispatchInterceptor
│   └── plugins/auth/             authPlugin(), guards, interceptor, bearer-policy (origens
│                                 de confiança do Bearer), safeReturnUrl()
├── crud/src/lib/
│   ├── crud.plugin.ts           crudPlugin()
│   ├── crud.types.ts, crud.adapters.ts, crud.hooks.ts, form-errors.ts
│   ├── inject-crud-resource/controller/page/form.ts
│   └── hooks/                   crud-toasts, crud-soft-delete, crud-invalidate
├── seo/src/lib/
│   ├── seo.model.ts             EvoSeoConfig (= seo.config.json), EVO_SEO_CONFIG
│   ├── seo-resolve.ts           função PURA: URL + config → tags (testável sem DOM)
│   ├── evo-seo.ts               escreve no <head> (Meta/Title/DOCUMENT, SSR-safe)
│   ├── provide-evo-seo.ts       provideEvoSeo() + EvoSeoTitleStrategy (+ segue o ResolveEnd)
│   └── not-found.ts             injectEvoNotFound(): HTTP 404 no SSR + noindex
├── bin/
│   ├── evo-seo.mjs              CLI do prebuild do consumidor: robots, sitemap, index.html, check
│   └── evo-seo-lib.mjs          partes puras do CLI (testadas em tools/evo-seo-lib.spec.mjs)
├── schematics/
│   ├── ng-add/                  instala + configura um projecto consumidor
│   ├── generators/               page, layout, ui-component, resource-plugin
│   └── utils/                    constants, styles, routes, theme-studio, seo — partilhado
└── styles/                       evolium-theme.css, -components.css, -layouts.css
```

## Fluxos de dados principais

### 1. A cascata de tema (quatro níveis)

```
[evoTokens] na instância
   ↓ (herança CSS — vence sempre)
data-evo-variant (dentro de @layer evo.variants)
   ↓
[evoTokens] num ancestral (herança CSS)
   ↓
:root no styles.css do projecto (fora de @layer — vence a tudo dentro de camada)
   ↓
fallback do var() no CSS do componente (@layer evo.components)
```

`EvoThemeStore.setToken()` escreve num `signal`; um `effect()` gera o CSS via
`buildThemeCss()` (função pura, testável sem DOM) e escreve-o num único
`<style id="evo-theme">`, procurado por id antes de criar — é isto que evita
duplicação na hidratação SSR.

### 2. O arranque do kernel de plugins

```
provideEvoServices(withBaseUrl(), withPlugin(authPlugin()), withPlugin(x()))
   ↓ provideEnvironmentInitializer()
sortPlugins()              — ordena por dependsOn, detecta ciclos
   ↓
para cada plugin, em ordem: plugin.setup(ctx) → EvoResourceRegistry.register()
   ↓ (só depois de TODOS os setup() terem corrido)
para cada plugin com augment: plugin.augment(ctx)  — estende outros plugins
```

`ctx.http.client(endpoints)` devolve um cliente tipado a partir de um mapa
declarativo (`endpoint()`), que marca cada pedido com o `EVO_PLUGIN_ID` no
`HttpContext`. O `evoDispatchInterceptor` (registado uma vez, globalmente) lê
esse id e encaminha para a cadeia de `interceptors` desse plugin — mais os
`sharedInterceptors` de qualquer plugin, incluindo o Bearer do `authPlugin`.

### 3. Autenticação

```
EvoLoginPage → inject(EvoAuth).login() → POST /auth/login (anonymous: true)
   ↓
adoptSession() → signal interno + ctx.storage.set('has-session', '1')
   ↓
pedidos seguintes → authBearerInterceptor (sharedInterceptors) acrescenta Bearer
                    só se a origem for de confiança (app, withBaseUrl, trustedOrigins)
   ↓ (se 401)
auth.refreshToken() → POST /auth/refresh (anonymous: true — evita ciclo infinito)
                      single-flight: 401 simultâneos partilham uma só renovação
   ↓
EvoLoginPage → navigateByUrl(safeReturnUrl(?returnUrl, redirectTo))
```

`EvoAuth` é um `InjectionToken` dedicado; `EvoResourceRegistry.get('auth')`
devolve o mesmo objecto pelo `EvoResourceMap` (declaration merging). Ver
`docs/plugins.md` para a extensão sem fork (`EvoAuthExtensions`).

### 4. Instalação num projecto consumidor (`ng add`)

```
ng add @evolium-kit/toolkit
   ↓
addDependency() — peer deps (@angular/cdk, @angular/forms)
   ↓
addRootProvider() × 3 — HttpClient+dispatcher, provideEvoServices, provideEvoTheme
   ↓
ensureLayerStatement() + appendStyles() — styles.css
   ↓
addRoutes() — evoAuthRoutes() em app.routes.ts
   ↓
addSeo() — pergunta "projecto público?" (omissão: não). Cria seo.config.json
           (indexable true/false), provideEvoSeo(seoConfig) + import do JSON,
           resolveJsonModule no tsconfig, "prebuild": "evo-seo"
```

### 5. SEO a cada build (sem IA)

```
npm run build → prebuild: evo-seo (bin do pacote)
   ↓ lê seo.config.json (única fonte do texto SEO)
robots.txt + sitemap.xml em outDir; bloco de tags por omissão no index.html
   ↓ compara as rotas de app.routes.ts (AST do TypeScript) com "pages"
lista só o que falta, uma linha por problema — silêncio quando está tudo bem
   ↓ em runtime
EvoSeoTitleStrategy.updateTitle() → EvoSeo → <head> (browser e SSR)
```

Um projecto privado (`indexable: false`) leva `noindex,nofollow` em tudo e **não**
bloqueia o rastreio no robots.txt — bloqueado, o robô nunca veria o `noindex`.

Idempotente: cada passo verifica `temSimbolo()` antes de escrever. **Dois
passos ficam manuais** (avisados na consola, não escritos):
`withComponentInputBinding()` e a rota do Theme Studio — ver
`.claude/KNOWN-BUGS.md`.

## O playground (`src/`)

Não é uma demo cosmética — é onde cada alteração é exercitada antes de ser
dada por terminada:

```
src/app/
├── app.config.ts           providers reais, incluindo o Theme Studio
├── app.routes.ts            evoAuthRoutes() + rota /painel + 404
├── demo-api.interceptor.ts  API falsa (sem backend real) para /demo-api/*
├── facturas.plugin.ts       plugin ESCRITO FORA da toolkit — prova o kernel
├── playground/               orquestrador + uma pasta por componente (<nome>/<nome>-demo.*),
│                             theme/, services/ e shared/demo.css
├── painel/                   dashboard real: painel.ts, painel-shell.ts
├── component-models/         modelos de outros projectos AINDA POR MIGRAR (entrada da
└── service-models/           skill /migrar-recurso) — excluídos do tsconfig.app.json
```

O `app.ts` monta também o `<evo-progress-bar mode="router">` ao lado do
`<router-outlet>`.

O registo do que já foi migrado/criado, com as decisões e o que ficou por
exercitar em cada recurso, vive em `projects/toolkit/RESOURCE-MIGRATE.md`.

Credenciais do mock: `ana@evolium.ao` / `1234`. Rotas: `/`, `/auth/login`,
`/painel` (atrás do guard), `/_evo/theme`.

## Ferramentas de build e verificação (`tools/`)

| Ficheiro                                       | Faz o quê                                                                                                                                                                                                                                                                  |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `generate-component-registry.mjs`              | descobre os componentes pelas pastas (`<nome>.tokens.ts`), junta `.preview.ts` e o `README.md` convertido em HTML, e escreve `components/src/lib/generated/`; corre antes de `build:lib`/`test:lib`                                                                        |
| `copy-schematic-assets.mjs`                    | copia `files/`, `collection.json`, `schema.json` para `dist/toolkit/schematics/`; escreve `package.json` com `type: commonjs`; corrige o `.npmignore` gerado pelo ng-packagr                                                                                               |
| `new.mjs`                                      | `npm run new:component/layout/page/plugin` — gera o esqueleto de um recurso novo (o `ng g …:ui-component` só resolve em projectos consumidores)                                                                                                                            |
| `generate-agents-md.mjs` + `agents-md-lib.mjs` | gera o `AGENTS.md` do pacote (`npm run gen:agents`, corre dentro do `build:lib`) — ver `docs/ai-context.md`                                                                                                                                                                |
| `publicar.mjs` + `publicar-lib.mjs`            | skill `/publicar`: valida, versão, pipeline local, ramo `release/vX.Y.Z` + PR (o `main` só aceita PRs). Depois do merge, `.github/workflows/tag-release.yml` cria a tag e arranca o `release.yml`; `--tag` é o recurso manual. A publicação em si é só pelo GitHub Actions |
| `verify-dist.mjs`                              | confirma que o artefacto tem os 8 entry points, as 3 folhas de estilo, os `exports`, os schematics, o `bin` `evo-seo`, o `LICENSE` e o `publishConfig` do npm público (`access: public`, `repository.url` certo para a provenance) — corre no CI a cada PR                 |
| `verify-install.mjs`                           | `npm pack` → `ng new` num tmp dir → `npm install` do tarball → `ng add` → `npm run build` (com o `prebuild` `evo-seo`; confirma robots.txt e `noindex` do caminho privado). O único teste que exercita a instalação real                                                   |

## Bugs já resolvidos (contexto, não acção)

Estes já estão corrigidos — registados aqui para quem tocar de novo nestas
áreas perceber porque o código é como é, e não os repetir:

1. **`EvoThemeStore.restore()` substituía os tokens em vez de os fundir** —
   um snapshot antigo apagava tokens novos (ex.: a paleta escura inteira).
   Corrigido para `{ ...defaults, ...saved }`.
2. **`authBearerInterceptor` estava em `interceptors`, não
   `sharedInterceptors`** — pedidos de outros plugins saíam sem `Authorization`.
3. **`"type": "module"` do ng-packagr quebrava os schematics CommonJS** —
   corrigido com um `package.json` local em `dist/toolkit/schematics/`.
4. **`./styles/*` e `./schematics/*` estavam fora do `exports`** — as folhas
   de CSS não eram importáveis fora do workspace de desenvolvimento.
5. **O `.npmignore` gerado pelo ng-packagr (`**/package.json`) apagava o
   `package.json` dos schematics do tarball** — só apanhado pelo
   `verify-install.mjs`, nunca pelos testes unitários.
6. **Conteúdo projectado (`ng-content`) não pode ser estilizado por
   `styleUrl` encapsulado** — `EvoField`/`EvoCard` precisam de estilos em
   `styles/evolium-components.css` e `evolium-layouts.css`, folhas globais.
7. **jsdom não resolve `var()` nem interpreta `@layer`** — os testes de
   cascata de componentes verificam o _texto_ do CSS gerado, não
   `getComputedStyle()`.
8. **`withComponentInputBinding()` atribui `undefined`** a inputs sem
   correspondência no `data` da rota, sobrepondo omissões — as páginas usam
   `transform` para as reinstalar.
9. **Rotas de `/auth/*` não podem viver no `authPlugin`** — criaria um ciclo
   (`/services` → `/pages` → `/services`). Vivem em `evoAuthRoutes()`, do
   lado de `/pages`.
10. **`ng add` "registava" o Theme Studio sem registar nada** — confirmado em
    produção em 2026-09-24 por um consumidor real (`/_evo/theme` dava sempre
    404). A causa: `provideEvoThemeStudio()` nunca foi chamado em lado nenhum
    do schematic — só `provideEvoComponents()` era acrescentado no passo dos
    metadados, e a mensagem final da consola ("Theme Studio em /_evo/theme")
    dava a entender, por engano, que estava pronto. Corrigido em `0.1.1` com
    `utils/theme-studio.ts`, um utilitário dedicado que insere
    `...(isDevMode() ? [provideEvoThemeStudio()] : [])` como a **primeira**
    entrada do array `providers` — antes do `provideRouter`, que é o
    requisito de ordem documentado em `docs/theming.md`. Não usa
    `addRootProvider` (que só sabe acrescentar ao fim); usa edição de texto
    directa no `Tree`, o mesmo padrão de `addRoutes()`. 5 testes de regressão
    em `ng-add.spec.ts` cobrem: o provider aparece; vem guardado por
    `isDevMode()`; vem antes do `provideRouter`; não aparece se a resposta for
    "não"; não duplica numa segunda corrida. Verificado também de ponta a
    ponta: `npm pack` do build corrigido → `npm install` → `ng generate
@evolium-kit/toolkit:ng-add` → inspecção byte-a-byte do `app.config.ts`
    gerado.
11. **Bugs que o jsdom não mostra, só o browser** (nos componentes da 0.3.x;
    detalhe nas notas de cada um em `projects/toolkit/RESOURCE-MIGRATE.md`).
    Moral: a regra "só está terminado depois de exercitado no playground" não
    é formalidade.
    - `EvoDrawer`: `block-size/inline-size: 100%` no eixo fixo não resolviam
      (o pane do CDK não tem altura definida) → `100dvh`/`100vw`; e o botão ×
      antes do corpo roubava o foco inicial ao primeiro campo → vai depois do
      rodapé.
    - `EvoMenu`: o Escape de um menu dentro de um `evo-modal` fechava também o
      modal (o despachante de teclado do CDK entrega-o ao `Dialog`) → ouvinte
      no `.cdk-overlay-pane`.
    - `EvoTabs`: `NG0950` ao ler um input obrigatório de um `EvoTab` acabado de
      criar (com `[tabs]`); e a 1.ª tecla após um clique não fazia nada porque
      o `FocusKeyManager` sincronizava num efeito assíncrono → o clique passou a
      chamar `setActiveItem` de forma síncrona, delegado em `EvoTabList`.
    - `EvoDataTable`: 3 problemas de layout/cascata só visíveis no browser.
    - `EvoCheckbox`/`EvoRadio`: o tema por omissão tem `--evo-focus-ring-width: 0px`,
      por isso copiar a regra de foco do `EvoSwitch`
      (`outline: var(--evo-focus-ring-width) solid …`) dá um anel de **0px** — só se vê
      no browser. Os dois usam `max(var(--evo-focus-ring-width), 2px)`.
    - `EvoTooltip`: o CSS do CDK (`.cdk-overlay-pane { z-index }`) está fora de qualquer
      `@layer` e vence a uma regra em camada — o token `--evo-tooltip-z-index` é aplicado
      em linha no pane; e o `FocusMonitor` toma um `mousedown` com `buttons`/`detail` a
      zero por um falso clique de leitor de ecrã (nos testes, simular com `buttons: 1`).
    - `EvoDatePicker`: escolher um mês/ano com o rato fechava o painel. O botão clicado era
      destruído ao trocar de vista, e o Chrome dispara um `focusout` **sem `relatedTarget` e com o
      alvo ainda ligado ao DOM** (`isConnected` é `true`) antes de o tirar — o jsdom não o
      dispara. Um fecho por "o foco saiu" tem de esperar um tick e ver se o alvo desapareceu.
      Regra: **nenhuma vista de um componente foi verificada só pela vista de dias** — percorrer
      cada vista no browser com cliques reais.
    - `EvoDatePicker`/`mask`: o `[value]` de um componente-filho só se re-aplica se o valor
      ligado **mudou desde o último ciclo de detecção** — um `reset()` a meio de uma escrita
      sem ciclo no meio não repunha o texto (nos testes, `detectChanges()` entre a escrita e o
      `reset()`). E um texto **a meio** emite `null`: se o texto fosse um `linkedSignal` do
      valor, o `null` apagava o que o utilizador escrevia — o texto só se re-deriva do valor
      quando este muda **de fora** (lembra-se `ultimoEmitido`).
    - `EvoToast`: **os overlays do CDK 21 são `popover="manual"`, ou seja, vivem no _top layer_
      do navegador, onde manda a ordem de `showPopover()` e não o `z-index`.** Um modal aberto
      depois do contentor dos toasts ficava por cima deles (escurecia-os e apanhava os cliques;
      `elementsFromPoint` devolvia o fundo do modal) — o jsdom não tem top layer. O `z-index: 1600`
      ficava sem efeito. Correcção: re-promover o contentor (`hidePopover`, mover para o fim,
      `showPopover`) quando entra um overlay **com fundo** depois dele. Isto vale para qualquer
      overlay que tenha de ficar sempre por cima. Corolário para o `EvoTooltip` e afins: o
      `z-index` em linha só ordena overlays que não estejam no top layer.
12. **Destino correcto de um recurso "serviço" que desenha UI.** `EvoModal` e
    `EvoDrawer` foram pedidos como serviços, mas `services` só pode importar de
    `core` (regra 1) → vivem em `components`, com um serviço (`EvoModalService`,
    `EvoDrawerService`) ao lado. Pela mesma razão a fonte assíncrona da tabela
    (`EvoDataTableSource`) está em `components`, não em `crud`.
13. **CI vermelho da 0.3.2 à 0.4.0 por causa do `prettier --check .`** (corrigido
    em 2026-12-07). Como o Prettier era o primeiro passo do `ci.yml`, o build,
    os testes e o `verify-install` do CI nunca chegavam a correr. Havia duas
    causas. A pasta `graphify-out/`, gerada e versionada, representava ~110 dos
    ~130 ficheiros: ficou no `.prettierignore`. Os restantes 18 ficheiros foram
    formatados. No Windows com `core.autocrlf=true`, o `prettier --check .` dá
    falsos positivos (a árvore de trabalho está em CRLF e o `.prettierrc`
    espera LF). Usar `--end-of-line auto` localmente; o índice continua em LF.
14. **`EvoSeo.set()` no construtor de uma página perdia-se** (0.5.0, apanhado por
    um consumidor real com SSR). O router cria o componente durante a activação e
    só depois chama `TitleStrategy.updateTitle()`, cujo `applyRoute()` reiniciava
    o contexto. Correcção: o `provideEvoSeo()` segue os eventos do router; a
    partir do `ResolveEnd` os `set()` ficam pendentes e o `applyRoute()` aplica-os
    (o `NavigationCancel`/`Error`/`Skipped` descarta-os). O `EvoSeo` **não** pode
    injectar o `Router` (ciclo `Router` → `TitleStrategy` → `EvoSeo` → `Router`):
    a subscrição vive num `provideEnvironmentInitializer`. Para páginas
    dinâmicas o README recomenda `resolve: { seo }`, que é determinístico no SSR.
