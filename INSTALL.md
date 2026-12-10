# Instalar a @evolium-kit/toolkit num projecto

Guia completo, do zero até teres a toolkit a funcionar. Lê-o pela ordem — cada
passo assume que o anterior está feito.

A toolkit está publicada no **npm público**: não precisas de conta na
organização, de token nem de `.npmrc`. Se já a usavas pelo GitHub Packages,
começa pelo [passo 3](#3-já-instalavas-pelo-github-packages-limpa-a-configuração-antiga).

---

## Índice

1. [Pré-requisitos](#1-pré-requisitos)
2. [Sem token, sem `.npmrc`](#2-sem-token-sem-npmrc)
3. [Já instalavas pelo GitHub Packages? Limpa a configuração antiga](#3-já-instalavas-pelo-github-packages-limpa-a-configuração-antiga)
4. [CI do teu projecto](#4-ci-do-teu-projecto)
5. [Instalar e configurar](#5-instalar-e-configurar)
6. [Rever o `styles.css`](#6-rever-o-stylescss)
7. [`withComponentInputBinding()` — passo manual](#7-withcomponentinputbinding--passo-manual)
8. [Theme Studio](#8-theme-studio)
9. [Confirmar que funciona](#9-confirmar-que-funciona)
10. [Ligar ao teu backend](#10-ligar-ao-teu-backend)
11. [Resolução de problemas](#11-resolução-de-problemas)

---

## 1. Pré-requisitos

| Requisito | Versão                |
| --------- | --------------------- |
| Node.js   | 20.19+, 22.12+ ou 24+ |
| Angular   | 21.2+                 |

Confirma a tua versão do Node antes de continuares:

```bash
node --version
```

Se o teu projecto ainda não existir, cria-o primeiro com `ng new` — a toolkit
instala-se sobre uma aplicação Angular já criada, não substitui o `ng new`.

---

## 2. Sem token, sem `.npmrc`

A `@evolium-kit/toolkit` está no registry público do npm
([npmjs.com/package/@evolium-kit/toolkit](https://www.npmjs.com/package/@evolium-kit/toolkit)).
Qualquer pessoa a instala, como qualquer outro pacote. **Não** precisas de:

- conta na organização do GitHub;
- Personal Access Token;
- `.npmrc` na máquina ou no projecto.

Licença: [Apache-2.0](projects/toolkit/LICENSE). Podes usar o código, mas
não o nome nem a marca "Evolium".

---

## 3. Já instalavas pelo GitHub Packages? Limpa a configuração antiga

Até à 0.3.6, a toolkit era publicada no GitHub Packages. Se o teu projecto
ou a tua máquina ainda têm essa configuração, o npm **continua a ir buscar o
pacote ao GitHub** e a pedir token, mesmo com o pacote já no npm público.

1. **No `.npmrc` do projecto e no `~/.npmrc` da tua máquina**, apaga a
   linha abaixo onde quer que esteja. Se o `.npmrc` do projecto ficar vazio,
   apaga-o também.

   ```ini
   @evolium-kit:registry=https://npm.pkg.github.com
   ```

2. **Actualiza a toolkit e regenera o lockfile.** No `package-lock.json`, os
   `resolved` antigos apontam para `npm.pkg.github.com`:

   ```bash
   npm install @evolium-kit/toolkit@latest
   ```

   Confirma que não sobrou nada: `npm.pkg.github.com` não pode aparecer em
   `package-lock.json`.

3. **Na tua máquina** (opcional, mas recomendado), apaga do `~/.npmrc` a
   linha `//npm.pkg.github.com/:_authToken=${GITHUB_PACKAGES_TOKEN}` e a
   variável de ambiente `GITHUB_PACKAGES_TOKEN`. Revoga também o PAT em
   GitHub → Settings → Developer settings → Personal access tokens.

---

## 4. CI do teu projecto

Também não precisa de nada. Um `npm ci` normal instala a toolkit. Se o
workflow tinha `registry-url: https://npm.pkg.github.com`, `scope:
'@evolium-kit'` ou `NODE_AUTH_TOKEN: ${{ secrets.PACKAGES_TOKEN }}` só por
causa dela, retira essas linhas e apaga o secret.

---

## 5. Instalar e configurar

```bash
ng add @evolium-kit/toolkit
```

> **Se aparecer o aviso "The package does not provide any `ng add`
> actions"**, o pacote instalou-se na mesma; só o passo seguinte falhou.
> Corre:
>
> ```bash
> ng generate @evolium-kit/toolkit:ng-add
> ```
>
> Isto acontecia com o GitHub Packages, que devolvia metadados abreviados
> sem o campo `schematics`. Com o npm público não deve acontecer. Se
> aparecer, confirma que fizeste o [passo 3](#3-já-instalavas-pelo-github-packages-limpa-a-configuração-antiga).

O schematic faz-te perguntas para configurar a tua aplicação.

| Pergunta                           | O que significa                                     | Resposta típica           |
| ---------------------------------- | --------------------------------------------------- | ------------------------- |
| `baseUrl` da API                   | onde vive o teu backend                             | `/api`, ou o URL completo |
| Registar o plugin de autenticação? | login, registo, recuperar senha                     | sim                       |
| Acrescentar as rotas `/auth/*`?    | páginas de login prontas a usar                     | sim                       |
| Registar o Theme Studio?           | ferramenta visual de personalização                 | sim                       |
| Projecto público (SEO)?            | sim: aparece no Google; não: fica fora (`noindex`)  | **não** é a omissão       |
| Configurar o Claude Code?          | o agente de IA passa a conhecer a toolkit instalada | sim                       |

A seguir, altera três ficheiros por ti, sem que precises de fazer nada:

- **`src/app/app.config.ts`** — acrescenta `provideHttpClient` (com o
  interceptor do kernel), `provideEvoServices`, `provideEvoTheme` e
  `provideEvoComponents`.
- **`src/styles.css`** — acrescenta a declaração `@layer` como primeira
  linha, e os `@import` das três folhas de estilo da toolkit.
- **`src/app/app.routes.ts`** — acrescenta `...evoAuthRoutes()`.

Para o SEO, nos dois sentidos da resposta, cria o **`seo.config.json`** na raiz
do projecto (`"indexable": true` ou `false`), acrescenta `provideEvoSeo(seoConfig)`
ao `app.config.ts`, `resolveJsonModule` ao `tsconfig.json` e `"prebuild": "evo-seo"`
ao `package.json`. A partir daí, cada `npm run build` gera o `robots.txt` e o
`sitemap.xml` e lista o SEO que falta (descrições, rotas novas sem entrada).
Responder "não" **não** é ficar sem SEO: é o projecto activamente fora dos motores
de busca. Para indicar o domínio logo na instalação:
`ng add @evolium-kit/toolkit --seo --site-url=https://loja.ao --site-name="Loja"`.
Num projecto com SSR, o host do `--site-url` entra também em
`security.allowedHosts` do `angular.json` (sem ele, o SSR cai para render no
cliente e as pré-visualizações nas redes sociais ficam genéricas). Com
`--site-url=auto`, os URLs usam a origem de cada pedido, e o build precisa de
`SITE_URL=https://…` para gerar o sitemap.
Detalhes em `node_modules/@evolium-kit/toolkit/seo/README.md`.

E, se respondeste "sim" ao Claude Code, cria na raiz
`.claude/skills/evolium-toolkit/SKILL.md` e um bloco no `CLAUDE.md`, que
mandam o agente ler `node_modules/@evolium-kit/toolkit/AGENTS.md` — o índice
de tudo o que a versão instalada oferece. Faz commit dos dois. Num projecto
que já tinha a toolkit: `ng g @evolium-kit/toolkit:ai-context`. Detalhes em
[`docs/ai-context.md`](docs/ai-context.md).

Podes correr `ng add @evolium-kit/toolkit` (ou `ng generate @evolium-kit/toolkit:ng-add`,
se foi esse o que usaste) outra vez mais tarde sem problemas: não duplica
providers, estilos nem rotas.

---

## 6. Rever o `styles.css`

Confirma que o `src/styles.css` começa exactamente assim:

```css
@layer theme, base, evo.tokens, evo.base, evo.components, evo.variants, evo.overrides,
  components, utilities;

@import 'tailwindcss'; /* só se já usares Tailwind no projecto */
@import '@evolium-kit/toolkit/styles/evolium-theme.css';
@import '@evolium-kit/toolkit/styles/evolium-components.css';
@import '@evolium-kit/toolkit/styles/evolium-layouts.css';
```

A linha `@layer` **tem de ser a primeira regra do ficheiro**, antes de
qualquer `@import`. Se ficar depois, as classes utilitárias do Tailwind
deixam de ganhar às regras da toolkit — e o sintoma é confuso: uma classe
`class="evo-button p-6"` parece não fazer nada.

---

## 7. `withComponentInputBinding()` — passo manual

> O `ng add` só te avisa deste passo na consola; ainda não o faz sozinho.

As páginas de login, registo e recuperação de senha recebem as suas opções
(por exemplo, para onde redireccionar depois de entrar) através do `data` da
rota. É o `withComponentInputBinding()` que liga esses dados aos componentes.

Abre `src/app/app.config.ts` e confirma que o `provideRouter` tem esta
feature:

```ts
import { provideRouter, withComponentInputBinding } from '@angular/router';

// …
providers: [
  provideRouter(routes, withComponentInputBinding()),
  // …
];
```

Sem isto, as páginas de autenticação abrem à mesma, mas ignoram
silenciosamente as opções que lhes tentes passar — não há erro nem aviso.

---

## 8. Theme Studio

**A partir da versão 0.1.1, isto é automático.** Se respondeste "sim" à
pergunta "Registar o Theme Studio?" no passo 5, o `ng-add` já acrescentou
`provideEvoThemeStudio()` como a primeira entrada de `providers`, guardado
por `isDevMode()` — não precisas de fazer nada aqui.

> **Instalaste com a versão 0.1.0?** Essa versão perguntava, mas não
> registava nada — `/_evo/theme` dava sempre 404, mesmo respondendo "sim".
> Corrige com:
>
> ```bash
> npm install @evolium-kit/toolkit@latest
> ng generate @evolium-kit/toolkit:ng-add
> ```
>
> Ou, à mão, em `src/app/app.config.ts`:
>
> ```ts
> import { isDevMode } from '@angular/core';
> import { provideEvoThemeStudio } from '@evolium-kit/toolkit/pages';
>
> providers: [
>   ...(isDevMode() ? [provideEvoThemeStudio()] : []),
>   provideRouter(routes, withComponentInputBinding()),
>   // …
> ];
> ```
>
> **A ordem importa.** Se `provideEvoThemeStudio()` vier depois do
> `provideRouter`, uma rota `**` (catch-all) da tua aplicação intercepta
> `/_evo/theme` antes de o Studio a conseguir usar — aparece um aviso
> explícito na consola do browser, em desenvolvimento, se isto acontecer.

---

## 9. Confirmar que funciona

```bash
ng serve
```

Verifica:

- **`http://localhost:4200/auth/login`** mostra a página de login da toolkit.
- **`http://localhost:4200/_evo/theme`** abre o Theme Studio (só existe em
  desenvolvimento — desaparece automaticamente numa build de produção).
- Um componente da toolkit funciona num ficheiro teu:

  ```ts
  import { Component } from '@angular/core';
  import { EvoButton } from '@evolium-kit/toolkit/components';

  @Component({
    selector: 'app-exemplo',
    imports: [EvoButton],
    template: `<button evoButton>Funciona</button>`,
  })
  export class Exemplo {}
  ```

Se tudo isto funcionar, a instalação está completa.

> **A raiz (`/`) também dá 404?** Isso é esperado, não é a toolkit — o
> `ng add` só acrescenta rotas para `/auth/*`. Um projecto novo não tem
> nenhuma rota para o caminho vazio (`''`) enquanto não a criares tu:
>
> ```ts
> // app.routes.ts
> export const routes: Routes = [
>   { path: '', redirectTo: 'auth/login', pathMatch: 'full' },
>   ...evoAuthRoutes(),
> ];
> ```
>
> Confirma também que `app.html` ainda tem `<router-outlet />` — se o
> substituíste por conteúdo teu (por exemplo para testar um componente),
> o router deixa de ter onde mostrar o que for encontrado.

---

## 10. Ligar ao teu backend

O plugin de autenticação já vem com a lógica de login, registo, renovação de
sessão e recuperação de senha — só precisa que o teu backend responda a
estes endpoints, relativos ao `baseUrl` que indicaste no passo 5:

| Método | Caminho                  | Corpo da resposta                                                     |
| ------ | ------------------------ | --------------------------------------------------------------------- |
| `POST` | `/auth/login`            | `{ access_token, expires_in, user: { id, email, full_name, roles } }` |
| `POST` | `/auth/register`         | igual ao login                                                        |
| `POST` | `/auth/refresh`          | igual ao login                                                        |
| `POST` | `/auth/password/recover` | vazia                                                                 |
| `POST` | `/auth/logout`           | vazia                                                                 |

Para os recursos próprios da tua aplicação (facturas, clientes, o que for), a
toolkit gera o esqueleto todo por ti:

```bash
ng g @evolium-kit/toolkit:resource-plugin facturas
```

Ver [`docs/plugins.md`](docs/plugins.md) para o guia completo de como um
plugin de serviço funciona por dentro.

---

## 11. Resolução de problemas

| Sintoma                                                          | Causa provável                                                             | Como resolver                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `npm install` dá `401`, `403` ou `ENEEDAUTH`                     | ainda há configuração do GitHub Packages a desviar o scope `@evolium-kit`  | passo 3 — `npm config get @evolium-kit:registry` tem de dar `undefined`     |
| `npm install` dá `404 Not Found` para `@evolium-kit/toolkit`     | idem, ou um registry interno/espelho que não replica o npm público         | passo 3; confirma `npm view @evolium-kit/toolkit version`                   |
| As classes da toolkit "não fazem nada"                           | a declaração `@layer` não é a primeira linha do `styles.css`               | passo 6                                                                     |
| Uma página de login ignora `redirectTo`                          | falta `withComponentInputBinding()`                                        | passo 7                                                                     |
| `/_evo/theme` dá 404, ou mostra a página errada                  | `provideEvoThemeStudio()` está depois do `provideRouter`, ou está em falta | passo 8 — olha também à consola do browser, o aviso diz exactamente isto    |
| `ng add` corre mas nada muda no `app.config.ts`                  | o símbolo já existia (o `ng add` não duplica)                              | confere manualmente se já está lá; se não estiver, corre `ng add` outra vez |
| `ng add` diz "The package does not provide any `ng add` actions" | o pacote ainda vem do GitHub Packages (metadados abreviados)               | passo 3; entretanto, `ng generate @evolium-kit/toolkit:ng-add`              |

Se nada disto resolver, confirma primeiro de onde vem o pacote:
`npm config get @evolium-kit:registry` (tem de dar `undefined`) e
`npm view @evolium-kit/toolkit version`. A maior parte dos problemas de
instalação vêm daí, não do projecto.
