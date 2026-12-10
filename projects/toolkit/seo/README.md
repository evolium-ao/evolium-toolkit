# @evolium-kit/toolkit/seo

SEO por página para uma web app ou landing page: título, meta tags, Open Graph e
Twitter (pré-visualização ao partilhar no WhatsApp, Facebook, LinkedIn, X), canónico
e JSON-LD. Tudo vem de um único ficheiro, o **`seo.config.json`**, que alimenta também o
CLI **`evo-seo`** (sitemap.xml, robots.txt, verificação).

Não depende de mais nenhum entry point da toolkit. Requer `@angular/router` e
`@angular/platform-browser`.

## Instalação

O `ng add @evolium-kit/toolkit` pergunta:

> Este projecto é público e deve aparecer nos motores de busca (SEO)?

| Resposta          | O que fica configurado                                                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **sim**           | `seo.config.json` com `"indexable": true`, `provideEvoSeo(seoConfig)`, `prebuild` com `evo-seo`. O build gera `sitemap.xml` e `robots.txt`.                          |
| **não** (omissão) | O mesmo, com `"indexable": false`: todas as páginas levam `noindex,nofollow` (no `index.html` e por página), sem sitemap. O projecto fica fora dos motores de busca. |

A omissão é **não**: um projecto só fica visível ao público se alguém disser que sim.
Para mudar de ideias depois, basta trocar `indexable` no `seo.config.json`.

Opções sem pergunta: `--site-url=https://exemplo.ao` e `--site-name="Nome"`. Sem
`--site-url` fica o URL de exemplo, e o `evo-seo` avisa até ser trocado. Num projecto
com SSR, o host do `--site-url` (e `localhost`) entra em `security.allowedHosts` do
`angular.json`. `--site-url=auto` usa a origem de cada pedido (ver
[Domínio automático](#domínio-automático-siteurl-auto)).

Instalação manual:

```ts
// app.config.ts
import { provideEvoSeo } from '@evolium-kit/toolkit/seo';
import seoConfig from '../../seo.config.json';

providers: [provideEvoSeo(seoConfig)];
```

O `import` de JSON precisa de `"resolveJsonModule": true` no `tsconfig.json` (o `ng add`
põe-no).

## `seo.config.json`

```json
{
  "indexable": true,
  "site": {
    "url": "https://loja.ao",
    "name": "Loja",
    "description": "Descrição por omissão, para páginas sem a sua.",
    "image": "/og-image.png",
    "logo": "/logo.png",
    "locale": "pt_AO",
    "twitter": "@loja",
    "titleTemplate": "%s | Loja"
  },
  "pages": {
    "/": {
      "title": "Loja",
      "description": "120 a 160 caracteres: o texto que aparece no Google e na pré-visualização ao partilhar.",
      "keywords": ["loja online", "comprar em Luanda"]
    },
    "/precos": { "title": "Preços", "description": "…" },
    "/artigos/:id": { "type": "article", "source": "src/app/data/artigos.json" }
  },
  "exclude": ["/auth", "/painel"],
  "outDir": "public",
  "index": "src/index.html",
  "routes": "src/app/app.routes.ts"
}
```

| Campo                       | Para quê                                                                                                                                                                                         |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `indexable`                 | `false` = projecto privado: `noindex,nofollow` em tudo, sem sitemap.                                                                                                                             |
| `site.url`                  | Domínio público, base do canónico, do sitemap e das imagens. `"auto"`: a origem do pedido (ver abaixo).                                                                                          |
| `site.titleTemplate`        | `%s` é o título da página. A página cujo título é o nome do site fica só com o nome.                                                                                                             |
| `pages`                     | SEO por caminho. `:param` serve páginas dinâmicas (texto em runtime, ver [Páginas dinâmicas](#páginas-dinâmicas)).                                                                               |
| `pages[…].source`           | Só em `:param`, só para o CLI: ficheiro JSON com um array; cada item dá uma entrada no sitemap (`:slug` ← `item.slug`, ou o próprio item se for texto).                                          |
| `pages[…].noindex`          | Esta página não se indexa, mesmo num site indexável.                                                                                                                                             |
| `pages[…].jsonLd`           | JSON-LD extra (ex.: `Article`, `BreadcrumbList`). `WebSite` e `Organization` já vão em todas as páginas.                                                                                         |
| `exclude`                   | Prefixos nunca indexados (`noindex`, sem canónico nem JSON-LD, fora do sitemap). **Sem** `Disallow` no robots.txt: o robô tem de chegar à página para ler o `noindex`, e o robots.txt é público. |
| `outDir`, `index`, `routes` | Só para o CLI, relativos ao `seo.config.json`.                                                                                                                                                   |

Precedência por página, do mais fraco para o mais forte: `site` → `pages[caminho]` →
`data.seo` da rota → `EvoSeo.set()`. O `title` da rota serve de título quando a página
não tem um.

## Na aplicação

`provideEvoSeo()` regista uma `TitleStrategy` que, a cada navegação (no browser e no
SSR), escreve no `<head>`: `<title>`, `description`, `keywords`, `robots`, `og:*`,
`twitter:*`, `<link rel="canonical">` e um `<script type="application/ld+json">`. O
canónico e o JSON-LD são procurados antes de criados (sem duplicados na hidratação).

`data.seo` numa rota (opcional; prefira `pages` no `seo.config.json`, que o CLI consegue verificar):

```ts
{ path: 'sobre', title: 'Sobre nós', component: Sobre, data: { seo: { description: '…' } satisfies EvoSeoPage } }
```

### Páginas dinâmicas

Para um artigo ou um produto, **use um resolver com a chave `seo`**. O router junta o
resultado ao `data.seo` antes de a navegação terminar, por isso o SEO fica certo no
HTML do SSR (o que os robôs das redes sociais lêem), sem depender da ordem de execução:

```ts
import { ResolveFn } from '@angular/router';
import { EvoSeoPage } from '@evolium-kit/toolkit/seo';

const seoDoProduto: ResolveFn<EvoSeoPage> = async (rota) => {
  const p = await inject(Produtos).porSlug(rota.paramMap.get('slug')!);
  return { title: p.nome, description: p.resumo, image: p.foto, imageAlt: p.nome };
};

{ path: 'produtos/:slug', component: ProdutoPage, resolve: { seo: seoDoProduto } }
```

Para dados que só chegam **depois** da navegação, `EvoSeo.set()`. Pode chamar-se no
construtor da página (a navegação ainda não terminou; o `set()` é guardado e aplicado
no fim) ou num `effect()`. Vale até à navegação seguinte:

```ts
export class ArtigoPage {
  private readonly seo = inject(EvoSeo);

  constructor() {
    effect(() => {
      const artigo = this.artigo();
      if (artigo) this.seo.set({ title: artigo.titulo, description: artigo.resumo });
    });
  }
}
```

No SSR, um `set()` depois de a navegação terminar só entra no HTML se os dados
chegarem antes de o Angular serializar a página; o resolver não tem esse risco.

Para o sitemap incluir as páginas dinâmicas, `source` na entrada `:param` do
`seo.config.json` (ver a tabela acima).

### Página não encontrada

`injectEvoNotFound()` no componente da rota `**`: no SSR a resposta sai com **HTTP
404**, e a página leva `noindex,nofollow` (sem canónico nem JSON-LD), para os robôs não
indexarem endereços que não existem:

```ts
export class NaoEncontrada {
  constructor() {
    injectEvoNotFound({ title: 'Página não encontrada' });
  }
}
```

### Domínio automático (`site.url: "auto"`)

Com `"auto"`, os URLs absolutos (canónico, `og:url`, `og:image`, JSON-LD) usam a origem
de onde a página foi pedida: o mesmo build serve um túnel (`*.trycloudflare.com`), o
staging e a produção.

- **No SSR**, a origem vem do `REQUEST`, já com os `X-Forwarded-Proto`/`X-Forwarded-Host`
  em que o `@angular/ssr` confia, e só para hosts em `security.allowedHosts` (ou
  `NG_ALLOWED_HOSTS`). Um host fora da lista cai para render no cliente — o `evo-seo`
  avisa. Curingas de túnel (`"*.trycloudflare.com"`) só em desenvolvimento.
- **No browser**, vem do `location`.
- **Sem pedido** (prerender, `CommonEngine`), vem da variável de ambiente `SITE_URL`;
  sem ela, os URLs saem relativos. Por isso, com `"auto"`, prefira
  `RenderMode.Server` (o `evo-seo` avisa se houver rotas em `Prerender`).
- **O CLI** precisa de um domínio fixo para o `sitemap.xml` e a linha `Sitemap:` do
  `robots.txt`: `SITE_URL=https://loja.ao npm run build`. Sem `SITE_URL`, não gera o
  sitemap e avisa.

Com um domínio real no `site.url`, o host do pedido é ignorado (canónico estável). No
CLI, `SITE_URL` sobrepõe-se também a um domínio real, sem editar o `seo.config.json`.

**Projecto com `TitleStrategy` própria:** `provideEvoSeo()` substitui a por omissão.
Quem já tem uma deve estendê-la e chamar `inject(EvoSeo).applyRoute(snapshot.url, título, dados)`.

## O CLI `evo-seo` — actualização a cada build, sem IA

O `ng add` acrescenta `"prebuild": "evo-seo"` ao `package.json` (num workspace com a
aplicação em `projects/<app>/`, `evo-seo --config projects/<app>/seo.config.json`,
porque o npm corre o `prebuild` na raiz), por isso cada
`npm run build` (local ou no CI) mantém o SEO a par do projecto:

1. gera `robots.txt` e `sitemap.xml` em `outDir` (com as páginas de cada `source`);
2. escreve as tags por omissão no `index.html`, entre `<!-- evo-seo:inicio … -->` e `<!-- evo-seo:fim -->`;
3. compara as rotas de `app.routes.ts` com `pages` e lista o que falta, uma linha por problema.
   Quando está tudo bem, não imprime nada.

Também assinala o que parte a pré-visualização nas redes sociais **sem erro visível**:

- imagem de partilha em WebP, SVG ou AVIF, acima de ~300 KB, ou que não existe em
  `public/` (o WhatsApp não a mostra);
- num projecto com SSR, o host do `site.url` fora de `security.allowedHosts` do
  `angular.json` — o `@angular/ssr` cai para render no cliente e os robôs vêem o
  `index.html` genérico (o CLI junta o `NG_ALLOWED_HOSTS` do ambiente, como o
  `@angular/ssr`; um `allowedHosts` passado no `server.ts` não o vê);
- rotas em `RenderMode.Prerender` com o domínio de exemplo ou `"auto"` sem `SITE_URL`:
  o HTML gerado no build fica com URLs errados.

```
[evo-seo] 2 a rever (seo.config.json):
  - /contactos: rota sem entrada em pages
  - /precos: description com 62 caracteres (ideal 120–160)
```

É determinístico e não usa IA: zero tokens. Um agente (ou uma pessoa) só tem de tratar as
linhas listadas, sem reler o projecto. **Ao criar uma página pública, acrescentar a
entrada em `pages` e correr `npx evo-seo`.**

| Opção        | Efeito                                                       |
| ------------ | ------------------------------------------------------------ |
| `--config f` | Outro ficheiro de configuração (omissão: `seo.config.json`). |
| `--check`    | Só verifica, não escreve.                                    |
| `--strict`   | Sai com código 1 se houver problemas (para o CI).            |
| `--quiet`    | Não diz que ficheiros actualizou.                            |

A variável de ambiente `SITE_URL` sobrepõe o `site.url` (obrigatória com `"auto"` para
haver sitemap).

Só toca no que ele próprio gerou: um `robots.txt` ou `sitemap.xml` escrito à mão fica
como está (com um aviso). O `prebuild` só corre com `npm run build`, não com `ng build`.

Rotas que o CLI não consegue ler sem executar código: spreads (`...evoAuthRoutes()`),
`loadChildren` e caminhos não literais. Essas páginas entram em `pages` à mão.

## Limites a conhecer

- **Redes sociais não executam JavaScript.** Numa app sem SSR/prerender, o WhatsApp,
  Facebook e LinkedIn só vêem as tags do `index.html` (as do site, geradas pelo
  `evo-seo`), não as de cada página. Para pré-visualização por página, usar SSR ou
  prerender — o `provideEvoSeo()` funciona igual no servidor.
- **`noindex` não é controlo de acesso.** Num projecto privado, as páginas ficam fora dos
  resultados, mas continuam acessíveis a quem tiver o link. O robots.txt de um projecto
  privado **permite** o rastreio de propósito: um robô bloqueado nunca leria o `noindex`.
  Um cabeçalho `X-Robots-Tag: noindex` no servidor é ainda mais forte (cobre também
  ficheiros que não são HTML).
- O `sitemap.xml` não leva `lastmod`: uma data que fosse sempre a do build seria pior do
  que nenhuma.

## API

| Símbolo                                                                                 | Tipo    | Descrição                                                     |
| --------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------- |
| `provideEvoSeo(config)`                                                                 | função  | Regista a configuração e a `EvoSeoTitleStrategy`.             |
| `EvoSeo`                                                                                | serviço | `set(pagina)`, `applyRoute(url, título?, dados?)`, `current`. |
| `EvoSeoTitleStrategy`                                                                   | classe  | A `TitleStrategy` que aplica o SEO a cada navegação.          |
| `injectEvoNotFound(página?)`                                                            | função  | HTTP 404 no SSR + `noindex`, para a página da rota `**`.      |
| `SEO_SITE_URL_AUTO`                                                                     | const   | `"auto"`: valor de `site.url` que usa a origem do pedido.     |
| `resolveSeo()`                                                                          | função  | Pura: resolve as tags de um URL (útil em testes e no SSR).    |
| `normalizeSeoPath`, `findSeoPage`, `isSeoExcluded`, `absoluteSeoUrl`, `serializeJsonLd` | funções | Auxiliares puras usadas por `resolveSeo()`.                   |
| `EvoSeoConfig`, `EvoSeoSite`, `EvoSeoPage`, `EvoSeoTags`, `EvoJsonLd`                   | tipos   | A forma do `seo.config.json` e do resultado.                  |
| `EVO_SEO_CONFIG`                                                                        | token   | A configuração injectada.                                     |
