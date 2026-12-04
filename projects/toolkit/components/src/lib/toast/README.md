# EvoToast — `EvoToastService` / `<evo-toast>`

Notificação curta que **não bloqueia** a página ("Guardado", "Falhou o envio", "Registo apagado — Desfazer"),
temável por tokens e editável no Theme Studio. Abre-se por código com o `EvoToastService`; os toasts vivem num
overlay do CDK, por posição, e são anunciados aos leitores de ecrã. A tag `<evo-toast>` é só o cartão (usa-se
para o pré-visualizar).

```
                                   ┌──────────────────────────────────────┐
  bottom-end (por omissão)         │▌ ✓  Registo apagado.   [Desfazer]  ×  │  ← cartão: tom (barra + ícone),
                                   │▌     descrição opcional              │    mensagem, acção, ×
                                   │▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁│  ← barra de tempo (showProgress)
                                   └──────────────────────────────────────┘
```

---

## Importar

```ts
import { EvoToastService } from '@evolium-kit/toolkit/components';

private readonly toasts = inject(EvoToastService);
```

Não precisa de provider: funciona sem `provideEvoToasts()`. A tag `<evo-toast>` (`EvoToast`) só se importa para
a pré-visualizar.

---

## API

### `EvoToastService`

| Método                               | Faz                                                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `show(config \| texto)`              | Abre um toast (ou actualiza o que tem o mesmo `id`). Devolve uma `EvoToastRef`.                                                |
| `success / error / warning / info`   | Atalhos por tom: `(mensagem, config?)`.                                                                                        |
| `loading(mensagem, config?)`         | Toast de espera: sem ×, não fecha sozinho.                                                                                     |
| `promise(promessa, mensagens, cfg?)` | "A carregar" enquanto pendente, depois sucesso ou erro. Devolve **a própria promessa** (a rejeição chega intacta ao chamador). |
| `dismiss(id?)` / `dismissAll()`      | Fecha um, ou todos.                                                                                                            |
| `openToasts`                         | `Signal` das `EvoToastRef` abertas (visíveis ou em fila).                                                                      |

### `EvoToastConfig`

| Campo            | Tipo                                                                                | Omissão                                             | Descrição                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `message`        | `string \| TemplateRef`                                                             | —                                                   | Obrigatório. Um `<ng-template>` recebe `let-ref` (a `EvoToastRef`).                              |
| `description`    | `string \| TemplateRef`                                                             | —                                                   | Segunda linha, mais discreta.                                                                    |
| `tone`           | `'neutral' \| 'success' \| 'error' \| 'warning' \| 'info' \| 'loading' \| string`   | `'neutral'`                                         | Cor, ícone e anúncio. Um tom desconhecido fica neutro, sem ícone.                                |
| `duration`       | `number` (ms)                                                                       | 5000; `0` em `error`/`loading`; ≥ 8000 com `action` | `0` não fecha sozinho. Ver "Tempo".                                                              |
| `position`       | `top-start \| top-center \| top-end \| bottom-start \| bottom-center \| bottom-end` | `bottom-end`                                        | Só se aplica ao abrir (`update()` não a muda). `start`/`end` seguem o sentido do texto.          |
| `action`         | `{ label, handler?, keepOpen? }`                                                    | —                                                   | Botão de acção (ex.: "Desfazer"). Corre o `handler(ref)` e fecha, salvo `keepOpen`.              |
| `closable`       | `boolean`                                                                           | `true`                                              | Mostra o ×.                                                                                      |
| `icon`           | `TemplateRef \| false`                                                              | o do tom                                            | Ícone próprio; `false` esconde-o.                                                                |
| `showProgress`   | `boolean`                                                                           | `false`                                             | Barra com o tempo que falta (só com `duration` > 0).                                             |
| `dismissOnClick` | `boolean`                                                                           | `false`                                             | Um clique no cartão (fora dos botões) fecha-o.                                                   |
| `id`             | `string`                                                                            | gerado                                              | Abrir outro com o mesmo `id` **actualiza** o aberto e reinicia o tempo.                          |
| `announce`       | `string`                                                                            | tom + mensagem + descrição                          | Texto lido pelos leitores de ecrã. **Obrigatório com `<ng-template>`** (senão nada é anunciado). |

### `EvoToastRef`

`id` · `closed: Promise<'timeout' \| 'close-button' \| 'escape' \| 'click' \| 'action' \| 'dismiss'>` (resolve
depois de o toast sair do ecrã) · `isOpen` · `update(patch)` (junta ao que existe; `undefined` repõe a omissão) ·
`dismiss()`.

### `provideEvoToasts(opções)`

| Opção      | Omissão        | Descrição                                                                                             |
| ---------- | -------------- | ----------------------------------------------------------------------------------------------------- |
| `position` | `'bottom-end'` | Posição por omissão.                                                                                  |
| `limit`    | `3`            | Quantos se vêem ao mesmo tempo, **por posição**; os outros esperam em fila.                           |
| `duration` | `5000`         | Duração por omissão (`0` desliga o fecho automático).                                                 |
| `tokens`   | —              | `--evo-*` aplicados ao contentor (ver "Personalizar": os `[evoTokens]` dos ancestrais não chegam lá). |

Textos por `provideEvoToastMessages({ close, success, error, warning, info, loading })`.

### Atributos do cartão (`<evo-toast>`)

`data-evo-tone`, `data-evo-closing` (a sair), `data-evo-paused` (tempo parado: rato, foco ou separador escondido).

---

## Exemplos

```ts
this.toasts.success('Registo guardado.');

// Acção
this.toasts.info('Registo apagado.', {
  action: { label: 'Desfazer', handler: () => this.repor() },
});

// Erro (não fecha sozinho), com descrição e "Tentar de novo"
this.toasts.error('Não foi possível guardar.', {
  description: 'Verifique a ligação.',
  action: { label: 'Tentar de novo', handler: () => this.guardar() },
});

// Mesmo id: o mesmo toast muda de "A guardar…" para "Guardado"
const ref = this.toasts.show({ id: 'gravar', message: 'A guardar…', tone: 'loading', duration: 0 });
ref.update({ message: 'Guardado.', tone: 'success', duration: undefined });

// Promessa
await this.toasts.promise(this.api.enviar(), {
  loading: 'A enviar…',
  success: (n) => `${n} ficheiros enviados.`,
  error: (e) => `Falhou o envio: ${(e as Error).message}.`,
});

// Conteúdo rico (announce é obrigatório com um <ng-template>)
this.toasts.success(modelo, { duration: 0, announce: 'Importação concluída. Ver relatório.' });
```

```html
<ng-template #modelo let-ref>
  <strong>Importação concluída</strong> —
  <a href="/relatorio" (click)="ref.dismiss()">ver relatório</a>
</ng-template>
```

```ts
// Globais
provideEvoToasts({ position: 'top-end', limit: 4, duration: 6000 });
```

### Tempo

`duration` por omissão: **5000 ms**; **`0`** (não fecha sozinho) nos tons `error` e `loading`, porque um erro tem de
ser lido e uma espera dura o que durar; **pelo menos 8000 ms** com `action`, porque é preciso tempo para a ler e
usar. Um `duration` explícito ganha sempre. O tempo **pára** enquanto o rato está sobre o cartão, enquanto o foco
está dentro dele e enquanto o separador está escondido, e **retoma com o que faltava**.

### Fila

Cada posição mostra no máximo `limit` toasts; os outros esperam e o tempo deles só começa quando aparecem. Fechar
um toast em fila tira-o logo.

---

## Personalizar

| Token                                                                           | Controla                                    | Herda de                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------- | -------------------------------------------------------- |
| `--evo-toast-bg` / `-fg` / `-border-color`                                      | fundo, texto, borda                         | `--evo-color-surface-raised` / `on-surface` / `border`   |
| `--evo-toast-radius` / `-shadow`                                                | raio, sombra                                | `--evo-radius-md` / `--evo-elevation-2`                  |
| `--evo-toast-success-color` / `-error-color` / `-warning-color` / `-info-color` | ícone, barra lateral e barra de tempo       | `--evo-color-success` / `danger` / `warning` / `primary` |
| `--evo-toast-accent-width`                                                      | largura da barra lateral (0 esconde-a)      | — (`0.25rem`)                                            |
| `--evo-toast-icon-size`                                                         | tamanho do ícone                            | — (`1.25rem`)                                            |
| `--evo-toast-progress-height`                                                   | altura da barra de tempo                    | — (`0.1875rem`)                                          |
| `--evo-toast-width`                                                             | largura máxima (encolhe para caber no ecrã) | — (`22.5rem`)                                            |
| `--evo-toast-gap` / `-offset` / `-padding`                                      | entre toasts, à borda do ecrã, interior     | `--evo-space-sm` / `--evo-space-lg` / `--evo-space-md`   |
| `--evo-toast-description-font-size`                                             | tamanho da descrição                        | `--evo-font-size-sm`                                     |
| `--evo-toast-duration`                                                          | animação de entrada e de saída              | `--evo-duration-fast`                                    |
| `--evo-toast-z-index`                                                           | `z-index` do contentor                      | — (`1600`)                                               |

Os botões (acção e ×) são `EvoButton` `ghost`/`sm`: herdam os `--evo-button-*`.

**Os `[evoTokens]` não chegam aos toasts.** O contentor vive no fim do `<body>`, fora de qualquer elemento da
aplicação (e um toast não nasce de um elemento, ao contrário de um tooltip). Personaliza-se **globalmente**, no
`:root` do projecto ou pelo Theme Studio, ou com `provideEvoToasts({ tokens: { 'toast-bg': '#0d9488' } })`.
Medido no Chrome: um override em `:root` chega ao cartão, ao ícone e à barra, e `--evo-toast-width` é limitado a
`viewport − 2 × --evo-toast-offset`.

```ts
provideEvoToasts({ tokens: { 'toast-radius': '999px', 'toast-accent-width': '0px' } });
```

No Theme Studio aparece em **Superfícies → Toast** (a pré-visualização mostra os cartões já abertos).

---

## Acessibilidade

- **Anúncio por `LiveAnnouncer`** (região viva persistente do CDK), e não por `role="alert"` em cada cartão: a
  região já existe quando o texto entra, o que os leitores de ecrã exigem para ler. `polite` nos tons normais,
  **`assertive` no `error`**. O texto é "Tom: mensagem descrição" (`Sucesso: Guardado.`), ou o `announce`. Uma
  actualização por `id` e o resultado de `promise()` são anunciados outra vez.
- O cartão é `role="group"` com `aria-labelledby` na mensagem; o tom é dito antes da mensagem (texto só para
  leitores de ecrã) e o ícone é `aria-hidden`. A cor nunca é a única pista: cada tom tem ícone de forma diferente.
- **Teclado:** Tab chega aos botões do cartão (o contentor está no fim do `<body>`); **Escape fecha só o toast que
  tem o foco**; o foco dentro do cartão pára o tempo (WCAG 2.2.1). `pointerenter` pára-o com o rato.
- **Movimento:** com `prefers-reduced-motion` não há animação de entrada/saída e a barra de tempo não se mostra.
  `forced-colors`: borda `CanvasText`, barra de tempo `Highlight`.
- **Limitações assumidas:**
  - Com um **modal** aberto, o foco fica preso no modal (focus trap do CDK): os botões do toast só se alcançam
    com o rato.
  - O `LiveAnnouncer` usa uma só região: duas notificações no mesmo instante podem fazer a segunda substituir a
    primeira antes de ser lida.
  - O toque não pára o tempo (não há `pointerleave` num ecrã táctil).
  - **Anel de foco:** os botões do cartão são `EvoButton`, cujo anel usa `--evo-focus-ring-width`, que é `0px` no
    tema por omissão. **Medido** no ×: `outline: 0px solid`. É o defeito já conhecido (`.claude/KNOWN-BUGS.md`),
    que afecta o toast por herança.
- **SSR-safe:** no servidor `show()` não desenha nada e devolve uma `EvoToastRef` já fechada.

### Por cima dos modais (top layer)

Os overlays do CDK são `popover="manual"`, ou seja, vivem no _top layer_ do navegador, onde manda a **ordem** em que
se mostram e não o `z-index`. Um modal aberto **depois** do contentor dos toasts ficava por cima deles (escurecia-os
e apanhava os cliques; **medido** com `elementsFromPoint`). O serviço mantém os toasts por cima: quando entra um
overlay **com fundo** (modal, drawer) depois do contentor, ou chega um toast novo nessa situação, o contentor é
re-promovido (esconde, vai para o fim, mostra). Isto repete a animação de entrada e faz recomeçar o tempo dos toasts
com `showProgress`, para a barra não ficar desfasada. Menus, selects e tooltips **não** disparam a promoção: ficam
por cima dos toasts, como esperado.

---

## Decisões (sem biblioteca de referência)

O desenho vem do padrão de notificações do WAI-ARIA (região viva, sem roubar o foco), do `LiveAnnouncer`/`Overlay` do
CDK e dos requisitos pedidos; **não** houve engenharia reversa de nenhuma biblioteca.

| Decisão                                             | Porquê                                                                                                                           |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Serviço + overlay por posição (e não uma tag fixa)  | um toast nasce de código (um pedido que falha), não de um sítio do template                                                      |
| `LiveAnnouncer` em vez de `role="alert"` por cartão | a região viva tem de existir antes de o texto entrar                                                                             |
| Erro e `loading` não fecham sozinhos                | um erro tem de ser lido; uma espera dura o que durar                                                                             |
| Limite 3 por posição, resto em fila                 | um ecrã cheio de toasts é pior do que um pequeno atraso                                                                          |
| `[evoTokens]` não se aplicam                        | o toast não tem elemento de origem; personaliza-se em `:root`/provider                                                           |
| **Fora desta versão**                               | arrastar para fechar (gesto: custo e testes), toque longo, empilhamento "recolhido" (estilo Sonner), hotkey para focar os toasts |

---

## Ficheiros

```
toast/
├── evo-toast.ts            EvoToast: o cartão (tempo, pausa, Escape, botões, saída)
├── toast-region.ts         EvoToastRegion: contentor de uma posição (interno)
├── toast.service.ts        EvoToastService, provideEvoToasts, anúncio, overlay, top layer
├── toast.store.ts          estado: lista, fila, ciclo de vida (interno; só EvoToastOptions é público)
├── toast-ref.ts            EvoToastRef
├── toast.types.ts          tipos públicos
├── toast.messages.ts       textos e provideEvoToastMessages
├── toast.css               estilos do cartão e do contentor (só var(--evo-*), sem declarar --evo-toast-*)
├── toast.tokens.ts         metadados para o Theme Studio (19 tokens)
├── toast.preview.ts        pré-visualização no Studio (não exportado)
├── evo-toast.spec.ts       testes do cartão (+ regra 1 e paridade do CSS)
├── toast.service.spec.ts   testes do serviço (fila, ids, promise, anúncio, top layer, SSR)
├── index.ts
└── README.md
```
