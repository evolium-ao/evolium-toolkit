# EvoTooltip — `[evoTooltip]`

Dica de contexto temável por tokens e editável no Theme Studio: um texto (ou
conteúdo rico) que aparece ao passar o rato ou ao focar, **por teclado**, o
elemento onde se põe. É uma directiva sobre qualquer elemento, desenhada num
overlay do CDK (no fim do `<body>`, por cima de modais e drawers).

```
          ┌─────────────────────┐
          │ Guarda as alterações │   ← painel (tooltip-bg/-fg/-radius/-padding-*)
          └──────────▲──────────┘      seta opcional (evoTooltipArrow)
                     ⌄  folga (tooltip-offset, 10px)
                 [ Guardar ]            ← o elemento com [evoTooltip]
```

---

## Importar

```ts
import { EvoTooltip } from '@evolium-kit/toolkit/components';

@Component({
  imports: [EvoTooltip],
  // …
})
```

---

## API

Todos os inputs levam o prefixo `evoTooltip` (é uma directiva que se põe em
qualquer elemento, e assim não colidem com os dele).

| Nome (no HTML)             | Tipo                                            | Omissão    | Descrição                                                                                            |
| -------------------------- | ----------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `evoTooltip`               | `string \| TemplateRef \| null`                 | `null`     | O conteúdo. Vazio, só espaços ou `null` não mostra nada.                                             |
| `evoTooltipPlacement`      | 12 posições (`top`, `top-start`, … `right-end`) | `'bottom'` | Onde o painel fica. `left`/`right` seguem o sentido do texto. Junto à borda vira para o lado oposto. |
| `evoTooltipSize`           | `'sm' \| 'md' \| 'lg' \| string`                | `'md'`     | Tamanho do texto (escala a partir de `--evo-tooltip-font-size`).                                     |
| `evoTooltipArrow`          | `boolean`                                       | `false`    | Seta a apontar ao elemento; acompanha o lado real depois de virar.                                   |
| `evoTooltipFollowCursor`   | `boolean`                                       | `false`    | O painel acompanha o cursor enquanto este está sobre o elemento.                                     |
| `evoTooltipDisabled`       | `boolean`                                       | `false`    | Não abre (e fecha se estiver aberto).                                                                |
| `evoTooltipEnterDelay`     | `number` (ms)                                   | `100`      | Atraso até aparecer.                                                                                 |
| `evoTooltipLeaveDelay`     | `number` (ms)                                   | `0`        | Atraso até desaparecer ao sair com o rato (somado a 100 ms de tolerância, ver abaixo).               |
| `evoTooltipEnterNextDelay` | `number` (ms)                                   | `0`        | Atraso até aparecer logo depois (500 ms) de outro tooltip ter fechado.                               |
| `evoTooltipLabel`          | `boolean`                                       | `false`    | Usa o texto como nome acessível (`aria-label`) em vez de descrição. Ver "Acessibilidade".            |
| `evoTooltipOpen`           | `boolean`                                       | `false`    | `model()`: `[(evoTooltipOpen)]`. Aberto ou fechado; por omissão abre sozinho.                        |

`exportAs: 'evoTooltip'`. O painel é um `evo-tooltip-panel` interno (exportado
só para a pré-visualização do Studio): **não se usa à mão**.

---

## Exemplos

```html
<button evoButton evoTooltip="Guarda as alterações">Guardar</button>

<!-- Conteúdo rico -->
<span [evoTooltip]="detalhe" evoTooltipPlacement="right-start" evoTooltipArrow>NIF</span>
<ng-template #detalhe><strong>NIF</strong><br />9 dígitos, sem espaços.</ng-template>

<!-- Só ícone: o texto é o nome -->
<button evoButton evoTooltip="Apagar" evoTooltipLabel><svg aria-hidden="true">…</svg></button>

<!-- Controlado -->
<span evoTooltip="Aberto por código" [(evoTooltipOpen)]="aberto">alvo</span>

<!-- Elemento desactivado: um desactivado não recebe eventos do rato → envólucro -->
<span evoTooltip="Porque está desactivado"><button evoButton disabled>Apagar</button></span>
```

**Abre** com o rato (não com o toque; o toque longo ficou de fora) e com o foco
vindo do **teclado** — um clique que dá foco não o abre. **Fecha** com Escape,
ao sair, ao perder o foco, ou por `evoTooltipOpen`.

**Escape dentro de um modal/drawer** fecha só o tooltip; o segundo Escape fecha
o modal.

**Passar do elemento para o painel.** O painel aceita o ponteiro
(WCAG 1.4.13): a folga ao elemento é a margem do próprio painel, por isso
atravessá-la não fecha o tooltip, e `leaveDelay` ganha 100 ms de tolerância ao
sair com o rato.

---

## Personalizar

| Token                                     | Controla                                                 | Herda de                                           |
| ----------------------------------------- | -------------------------------------------------------- | -------------------------------------------------- |
| `--evo-tooltip-bg`                        | fundo                                                    | `--evo-color-on-surface` (invertido face à página) |
| `--evo-tooltip-fg`                        | cor do texto                                             | `--evo-color-surface`                              |
| `--evo-tooltip-border-color`              | borda                                                    | `--evo-tooltip-bg` (invisível)                     |
| `--evo-tooltip-radius`                    | raio                                                     | `--evo-radius-md`                                  |
| `--evo-tooltip-padding-block` / `-inline` | espaço interior                                          | `--evo-space-xs` / `--evo-space-sm`                |
| `--evo-tooltip-max-width`                 | largura máxima (o texto quebra)                          | — (`20rem`)                                        |
| `--evo-tooltip-offset`                    | folga ao elemento; também a zona onde o rato pode passar | — (`0.625rem`)                                     |
| `--evo-tooltip-font-size`                 | tamanho do texto (`sm`/`lg` escalam daqui)               | `--evo-font-size-sm`                               |
| `--evo-tooltip-font-weight`               | peso do texto                                            | — (`400`)                                          |
| `--evo-tooltip-line-height`               | altura da linha                                          | — (`1.4`)                                          |
| `--evo-tooltip-shadow`                    | sombra                                                   | `--evo-elevation-2`                                |
| `--evo-tooltip-arrow-size`                | lado da seta                                             | — (`0.5rem`)                                       |
| `--evo-tooltip-z-index`                   | `z-index` do painel no contentor de overlays             | — (`1500`)                                         |

O painel vive no fim do `<body>`: os `[evoTokens]` do elemento e dos seus
ancestrais são **copiados** para ele a cada abertura (para o `.cdk-overlay-pane`,
de onde o `z-index` também os lê). O `z-index` é aplicado em linha, porque o CSS
do CDK, fora de qualquer `@layer`, venceria a uma regra em camada.

```html
<button evoTooltip="…" [evoTokens]="{ 'tooltip-bg': '#0d9488', 'tooltip-radius': '999px' }">
  …
</button>
<section [evoTokens]="{ 'tooltip-max-width': '160px' }">
  …tooltips aqui dentro ficam estreitos…
</section>
```

No Theme Studio aparece em **Superfícies → Tooltip**. Como um tooltip só existe
com rato ou foco, a pré-visualização mostra os painéis já desenhados e um botão
com um tooltip a sério.

---

## Acessibilidade

- **Descreve, não rotula.** Por omissão o texto liga-se ao elemento por
  `aria-describedby` (o `AriaDescriber` do CDK, que o mantém mesmo com o tooltip
  fechado) e o nome acessível continua a ser o do próprio elemento. Um
  `<ng-template>` só existe como painel (`role="tooltip"`, com `id`): o
  `aria-describedby` aponta-lhe **enquanto está aberto**.
- **`evoTooltipLabel`** põe o texto em `aria-label`: só para elementos **sem texto
  visível** (um botão só com ícone). Com texto visível, o nome visível deixaria
  de contar (WCAG 2.5.3). Um `<ng-template>` não pode ser rótulo.
- **Teclado:** abre com o foco vindo de Tab/teclado, fecha com Escape ou ao sair
  do elemento. Escape trata só o tooltip (o overlay do topo recebe o teclado).
- **Hoverable e persistente** (WCAG 1.4.13): o painel aceita o ponteiro, não
  desaparece sozinho enquanto há foco ou rato, e Escape fecha-o.
- Sem `pointer-events: none` e sem informação só no tooltip: um tooltip é
  complemento, nunca o único sítio de uma instrução essencial.
- **Toque:** ignora o ponteiro de toque (o toque longo não está implementado);
  o foco continua a funcionar. SSR-safe: o overlay só se cria no navegador.
- `forced-colors`: a borda usa `CanvasText`.

---

## Referência: `Tooltip` do Joy UI

Medido ao vivo em `v7.mui.com/joy-ui/react-tooltip` (Chrome) e lido na API.

| Medido / lido                                                                                                                      | Decisão                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Painel no `<body>`, `bottom`, folga 10 px, centrado; raio 6 px; padding 4×6 px; 14 px; `z-index` 1500; `pointer-events: auto`      | **igual** (medido; mesmos valores por omissão onde há equivalente)                               |
| Abre com o rato; Escape fecha                                                                                                      | **igual** (medido)                                                                               |
| Abre com o foco programático/visível                                                                                               | **igual** (medido); aqui só com origem de teclado ou de código, nunca de rato                    |
| Põe `aria-label` (o título) no gatilho **mesmo que tenha texto visível** ("Solid" → `aria-label="Delete"`), sem `aria-describedby` | **corrigido**: descreve por omissão (`aria-describedby`); `evoTooltipLabel` só para só-ícone     |
| `enterDelay` 100, `leaveDelay` 0, `enterNextDelay` 0, `enterTouchDelay` 700 ms (lidos da API)                                      | **mantidos** os três primeiros; os tempos **não foram medidos**; toque longo **deixado de fora** |
| Fecho ao perder o foco: **inconclusivo** na medição (o próximo Tab já abria outro)                                                 | não documentado como "medido" da Joy; aqui fecha (verificado no playground)                      |
| `variant`/`color`, `slots`/`slotProps`, `modifiers`, `disablePortal`, `keepMounted`, `describeChild`                               | **deixados de fora** (`describeChild` é o comportamento por omissão aqui)                        |
| `followCursor`, `arrow`, `open`, `disableInteractive`                                                                              | **mantidos** (`disableInteractive` ↔ não há: o painel é sempre interactivo)                      |

---

## Ficheiros

```
tooltip/
├── evo-tooltip.ts         EvoTooltip (directiva) + EvoTooltipPanel (interno)
├── tooltip.css            estilos do painel (só var(--evo-*), sem declarar --evo-tooltip-*)
├── tooltip.tokens.ts      metadados para o Theme Studio
├── tooltip.preview.ts     pré-visualização no Studio (não exportado)
├── evo-tooltip.spec.ts    testes (hover, foco, Escape, ARIA, regra 1 + paridade do CSS)
├── index.ts
└── README.md
```
