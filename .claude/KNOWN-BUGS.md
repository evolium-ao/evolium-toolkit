# Bugs conhecidos

Problemas já identificados, ainda por corrigir. Encontraste um destes de
novo? Não investigues do zero — confirma primeiro que não está aqui descrito
com a causa já apurada.

Bugs que já foram corrigidos **não** ficam aqui — vivem em
`.claude/PROJECT_OVERVIEW.md`, secção "Bugs já resolvidos", como contexto
histórico.

Convenção de estado: 🔴 por resolver · 🟡 contornado (workaround documentado,
correcção definitiva em falta) · 🟢 correcção pronta, a aguardar validação.

---

## 🟢 `ng add` falha com "does not provide any `ng add` actions" — limitação do GitHub Packages, não da toolkit

> **Correcção pronta, a aguardar validação (2026-12-03):** a publicação passou
> para o npm público (`registry.npmjs.org`), que devolve os metadados
> completos, incluindo `schematics`. Só fica resolvido depois de um
> `ng add @evolium-kit/toolkit` **sem token e sem `.npmrc`**, contra a
> primeira versão publicada no npm, correr o schematic directamente. Nesse
> momento, retirar daqui e acrescentar a "Bugs já resolvidos" no
> `PROJECT_OVERVIEW.md`. O texto abaixo é o diagnóstico original.

**Confirmado em produção** em 2026-09-24, reportado por um consumidor real a
instalar `@evolium-kit/toolkit@0.1.0`.

**Causa apurada e verificada:** o `ng add` consulta os metadados do pacote no
registry (passo "Loading package information") _antes_ de instalar, para
decidir se avança. O GitHub Packages devolve aqui uma versão **abreviada**
desses metadados (confirmado com `npm view @evolium-kit/toolkit
--registry=https://npm.pkg.github.com`), sem campos personalizados como
`schematics`. O Angular CLI conclui, por isso, que o pacote não tem `ng add`
para oferecer — mesmo o pacote instalado a seguir estar perfeitamente
correcto.

**Prova de que o pacote em si está correcto:** o tarball publicado foi
descarregado e inspeccionado directamente (`npm pack` + extracção); o
`package.json` lá dentro tem `"schematics": "./schematics/collection.json"`
correcto, e todos os ficheiros do schematic estão presentes. Depois de um
`ng add` "falhado", o `package.json` instalado em `node_modules` também tem
o campo correcto.

**Contorno verificado, reproduzido de ponta a ponta:**

```bash
ng add @evolium-kit/toolkit        # instala o pacote; o aviso não impede isto
ng generate @evolium-kit/toolkit:ng-add   # corre o schematic, lê do disco
```

O `ng generate` funciona sempre, porque lê o `package.json` já instalado em
disco, e não os metadados abreviados do registry. Testado com todas as
opções (`--base-url`, `--auth`, `--auth-routes`, `--theme-studio`,
`--skip-install`) — altera `package.json`, `app.config.ts`, `styles.css` e
`app.routes.ts` correctamente.

**Documentado em:** `INSTALL.md`, passo 5.

**Correcção definitiva pendente:** não há nada a corrigir do lado da
toolkit — isto é uma limitação de como o GitHub Packages implementa a API
de registry npm. As opções, nenhuma perfeita:

- manter o contorno documentado (actual);
- investigar se existe algum campo do `package.json` que o GitHub Packages
  preserve nos metadados abreviados e que possa servir de sinal alternativo
  (não confirmado que exista);
- migrar a publicação para um registry com metadados completos (Verdaccio
  próprio, Artifactory, ou o npm público) — **escolhida em 2026-12-03: npm
  público** (ver o aviso no topo desta entrada).

---

## 🟡 `ng add` não injecta `withComponentInputBinding()`

**Onde:** `projects/toolkit/schematics/ng-add/index.ts`

O `provideRouter()` do projecto consumidor precisa da feature
`withComponentInputBinding()` para as páginas de autenticação (`EvoLoginPage`,
etc.) receberem as suas opções pelo `data` da rota. O schematic não a injecta.

**Sintoma sem a correcção:** as páginas abrem normalmente, mas ignoram
silenciosamente inputs como `redirectTo` — sem erro nem aviso.

**Contorno actual:** documentado como passo manual no `INSTALL.md` (passo 7),
e o `ng-add/index.ts` já avisa na consola no fim da instalação.

**Correcção pendente:** o `addRootProvider` teria de detectar se
`provideRouter(routes)` já existe sem `withComponentInputBinding()` e
reescrever a chamada para a acrescentar — mais delicado do que os outros
`addRootProvider` do schematic, que só acrescentam um provider novo à lista;
este precisa de **modificar os argumentos de uma chamada existente**.

---

## 🔴 `temSimbolo()` dá falso positivo por correspondência de substring

**Onde:** `projects/toolkit/schematics/ng-add/index.ts` (função `temSimbolo`),
`projects/toolkit/schematics/utils/theme-studio.ts`.

**Descoberto** em 2026-09-24, ao corrigir manualmente um projecto real que
tinha ficado num estado intermédio (import órfão de
`provideEvoThemeStudio`, sem a chamada correspondente — situação criada por
edição manual do consumidor, não pelo `ng-add`).

Todas as verificações de idempotência usam `conteudo.includes(simbolo)`. O
problema: **`"provideEvoTheme"` é uma substring literal de
`"provideEvoThemeStudio"`**. Um ficheiro que contenha `provideEvoThemeStudio`
em qualquer forma — mesmo só como import nunca usado — faz
`temSimbolo(tree, sourceRoot, 'provideEvoTheme')` devolver `true`, e o passo
4 (registo do tema) salta-se a si próprio por pensar que já está feito.

Pela mesma razão, `addThemeStudioProvider()` (o novo utilitário da 0.1.1) usa
`conteudo.includes('provideEvoThemeStudio')` como verificação de
idempotência — que também dá falso positivo perante um import órfão sem a
chamada, e por isso **não corrige** um projecto nesse estado específico ao
correr `ng add` outra vez.

**Sintoma:** correr `ng add`/`ng generate :ng-add` uma segunda vez num
projecto com um destes símbolos presentes apenas parcialmente (ex.: só o
import, sem a chamada) não repara nada — assume, incorrectamente, que já
está tudo configurado.

**Não afecta uma instalação nova** (`ng add` numa aplicação Angular virgem):
nesse caso nenhum destes símbolos existe antes de o schematic correr, e a
ordem de execução evita a colisão. Confirmado com 28 testes automáticos e
instalação real ponta a ponta.

**Correcção pendente:** trocar `includes()` por uma verificação que exija
que o símbolo seja seguido de `(` (uma chamada, não uma import), ou usar
`/\bprovideEvoTheme\s*\(/` em vez de `/\bprovideEvoTheme\b/` — o `\b` sozinho
não chega, porque `provideEvoThemeStudio` também bate certo com `\bprovideEvoTheme`
seguido de mais letras sem fronteira de palavra a meio (é preciso ancorar ao
parêntese de abertura, não à fronteira de palavra).

---

## 🔴 `assertRouteReachable()` nunca foi exercitado contra um wildcard real

**Onde:** `projects/toolkit/pages/src/lib/theme-studio/provide-evo-theme-studio.ts`

A lógica que detecta uma rota `**` a sombrear `/_evo/theme` foi escrita e
lida, mas **nunca testada** contra um projecto com um wildcard de verdade — o
playground (`src/app/app.routes.ts`) não tem nenhuma rota `**` antes da rota
do Studio para a provocar.

**Risco:** se a lógica de comparação de índices estiver errada, só se
descobre num projecto consumidor real, não no desenvolvimento da toolkit.

**Para corrigir:** acrescentar um teste (unitário ou no playground) que
registe deliberadamente `{ path: '**' }` antes do Theme Studio e confirme que
o aviso aparece.

---

## 🔴 Comportamento responsivo do `EvoDashboardShell` nunca verificado visualmente

**Onde:** `projects/toolkit/layouts/src/lib/dashboard-shell/dashboard-shell.css`

O CSS para ecrã estreito (`@media (width < 1024px)`, sidebar em overlay) foi
escrito seguindo o padrão documentado, mas todas as verificações no browser
durante o desenvolvimento usaram viewport de desktop (screenshots a
1568×687). Nunca foi confirmado visualmente que o overlay, o `box-shadow` de
fundo e o comportamento de toque funcionam como esperado em mobile.

**Para corrigir:** abrir o playground com viewport reduzido (ou nas
ferramentas de DevTools em modo responsivo) e confirmar visualmente.

---

## 🔴 `EvoSwitch` (e outros) sem anel de foco visível no tema por omissão

**Onde:** `projects/toolkit/components/src/lib/switch/switch.css` (e qualquer
componente com `outline: var(--evo-focus-ring-width) solid …`).

**Descoberto** em 2026-11-18, ao construir o `EvoCheckbox`: o tema por omissão
(`styles/evolium-theme.css`) tem `--evo-focus-ring-width: 0px` — os campos de
texto usam a borda/anel próprios —, por isso uma regra que use só esse token dá
`outline: 0px solid …`. O `EvoCheckbox`/`EvoRadio` resolveram-no com
`max(var(--evo-focus-ring-width), 2px)`.

**Confirmado também no `EvoButton`** (2026-11-18, ao construir o `EvoToast`):
medido no Chrome, o × do toast (um `EvoButton`) com foco tem
`outline: 0px solid`; e o CSS de `button.css:41` e de `.evo-input:focus-visible`
(`evolium-components.css`) usa o mesmo `var(--evo-focus-ring-width)` a seco.
**Não medido** no `EvoSwitch` e nos restantes, mas pelo CSS têm o mesmo
problema, ou seja, nenhum indicador de foco por teclado com o tema por omissão
(WCAG 2.4.7). O `EvoToast` herda o defeito pelos seus botões.

**Para corrigir:** confirmar no browser, por componente (Tab até ao elemento e
medir `outline-width`), e aplicar o mesmo mínimo — ou decidir se o tema deve
passar a ter um `--evo-focus-ring-width` não nulo.

---

## 🔴 `EvoTextField` com erro desactualizado depois de `enable({ emitEvent: false })` — por confirmar

**Onde:** `projects/toolkit/components/src/lib/text-field/`

**Reportado** em 2026-12-10 por um consumidor real (a loja do TODO de SEO), **ainda
não reproduzido aqui.** Segundo o relato, o componente só actualiza a mensagem de
erro quando o controlo emite eventos; um `enable({ emitEvent: false })` (ou outra
mudança de estado sem eventos) deixa o erro antigo à vista.

**Para corrigir:** reproduzir num teste (`FormControl` desactivado com erro →
`enable({ emitEvent: false })` → ver a mensagem). Se se confirmar, reagir também ao
`statusChanges`/`events` do controlo, ou documentar a limitação no README do
componente.

---

## 🔴 `inject()` num `interceptor` de plugin rebenta na repetição após 401 — por confirmar

**Onde:** `projects/toolkit/services/src/lib/kernel/http/dispatch.interceptor.ts`

**Descoberto** em 2026-12-17, por leitura, ao fazer o passo 1 do plano OWASP. Ainda
**não reproduzido**. O `evoDispatchInterceptor` compõe a cadeia com `reduceRight`
e chama cada interceptor directamente, sem `runInInjectionContext`, ao contrário
do que o `withInterceptors()` do Angular faz. Na primeira passagem, a chamada é
síncrona e ainda corre dentro do contexto do próprio dispatcher, por isso
funciona. Mas o `authBearerInterceptor` volta a chamar `next()` **de forma
assíncrona** depois de um 401, depois da renovação ou com o token já renovado. Aí,
um interceptor de plugin (`interceptors`) que chame `inject()` daria `NG0203`. O
`auth` não tem interceptors próprios, e por isso os testes não o apanham.

**Para corrigir:** reproduzir num teste (plugin com um interceptor que faça
`inject()`, mais um 401 seguido de renovação). Se se confirmar, capturar o
`EnvironmentInjector` no dispatcher e envolver cada interceptor em
`runInInjectionContext`.

---

## 🔴 Inconsistência de nomes entre workspace, projecto Angular e repositório

**Onde:** `package.json` (raiz), `angular.json`

Três nomes diferentes coexistem sem problema técnico, mas são confusos para
quem chega de novo:

- `package.json` raiz: `"name": "toolkit"`
- Projecto Angular em `angular.json`: `evolium-app-overview`
- Repositório no GitHub: `evolium-toolkit`
- Pacote publicado: `@evolium-kit/toolkit`

Nenhum destes precisa de coincidir para o build funcionar, mas a
inconsistência já gerou confusão durante o desenvolvimento (ex.: o script
`serve:ssr:evolium-app-overview` ficou com um nome desalinhado depois de o
`package.json` raiz ter sido renomeado para `toolkit`).

**Para corrigir:** decisão de baixa prioridade — escolher um nome e
alinhar os três, ou aceitar formalmente a distinção (workspace ≠ projecto
Angular ≠ repositório) e documentá-la em vez de a corrigir.
