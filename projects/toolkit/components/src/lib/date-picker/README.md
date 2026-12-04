# EvoDatePicker — `<evo-date-picker>`

Campo de data com calendário, temável por tokens e editável no Theme Studio: uma
caixa de texto com **máscara** (`dd/MM/yyyy`) e um painel com as vistas **dia → mês →
ano**. Compõe o `EvoTextField` (etiqueta, ajuda, erro, tamanhos, `clearable`, `touched`…)
e o `EvoButton`, e abre num popover como o `EvoSelect`.

```
 Até à data
 ┌────────────────────────────┬───┐        ┌─ painel ──────────────────┐
 │ 20/11/2026                 │ 📅│  ───►  │ <  Novembro de 2026  >    │
 └────────────────────────────┴───┘        │ Dom Seg Ter Qua Qui Sex Sáb│
  máscara 00/00/0000 (text-field `mask`)   │  …   (dia = botão)         │
  valor = '2026-11-20' (string ISO)        │ Hoje                Limpar │
                                           └───────────────────────────┘
```

O valor é uma **string ISO** (`'2026-11-20'`) ou `null`: seguro em SSR e JSON, igual
ao `<input type="date">`. O texto mostra-se no `format` (por omissão `dd/MM/yyyy`).

---

## Importar

```ts
import { EvoDatePicker } from '@evolium-kit/toolkit/components';

@Component({
  imports: [EvoDatePicker],
  // …
})
```

---

## API

| Nome                                                                                                                      | Tipo                       | Omissão        | Angular   | Descrição                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------- | --------- | -------------------------------------------------------------------------------------------------------------------- |
| `value`                                                                                                                   | `string \| null`           | `null`         | `model()` | A data em `AAAA-MM-DD`. Suporta `[(value)]`.                                                                         |
| `open`                                                                                                                    | `boolean`                  | `false`        | `model()` | Painel aberto. Suporta `[(open)]`.                                                                                   |
| `format`                                                                                                                  | `string`                   | `'dd/MM/yyyy'` | `input()` | `dd`, `MM`, `yyyy` por qualquer ordem, com separadores livres. Define a máscara e o texto.                           |
| `min`, `max`                                                                                                              | `string \| null`           | `null`         | `input()` | Limites (`AAAA-MM-DD`), inclusive.                                                                                   |
| `isDateDisabled`                                                                                                          | `(iso: string) => boolean` | `null`         | `input()` | Datas bloqueadas.                                                                                                    |
| `firstDayOfWeek`                                                                                                          | `number \| null`           | do locale      | `input()` | 0 (domingo) a 6 (sábado). Sem valor: `Intl.Locale` (`getWeekInfo`) ou, se o navegador não o diz, segunda.            |
| `weekNumbers`                                                                                                             | `boolean`                  | `false`        | `input()` | Coluna com a semana ISO (a da quinta-feira de cada linha).                                                           |
| `locale`                                                                                                                  | `string`                   | `'pt'`         | `input()` | Locale dos nomes (`Intl`). Por omissão o das mensagens, não o `LOCALE_ID` (ver "Locale").                            |
| `label`, `hideLabel`, `hint`, `placeholder`, `size`, `optional`, `required`, `disabled`, `readonly`, `clearable`, `error` |                            |                | `input()` | Passados ao `EvoTextField`, com o mesmo significado. `placeholder` por omissão é o formato em letras (`dd/mm/aaaa`). |

Atributos do host: `data-evo-size`, `data-evo-open`.

---

## Exemplos

```html
<evo-date-picker [(value)]="ate" label="Até à data" clearable />

<evo-date-picker formControlName="nascimento" label="Data de nascimento" [max]="hoje" />

<!-- Formato ISO, com intervalo e datas bloqueadas -->
<evo-date-picker
  [(value)]="entrega"
  label="Entrega"
  format="yyyy-MM-dd"
  min="2026-11-05"
  max="2026-12-20"
  [isDateDisabled]="fimDeSemana"
  [firstDayOfWeek]="1"
  weekNumbers
/>
```

```ts
protected readonly fimDeSemana = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return dia === 0 || dia === 6;
};
```

### Formulários, erros e validação

Texto a meio, impossível (`30/02/2026`) ou fora de `min`/`max`/`isDateDisabled` dá
**`null`** e um **erro de validação no controlo** (nunca um valor antigo escondido):

| Chave do erro       | Quando                                   | Detalhe                            |
| ------------------- | ---------------------------------------- | ---------------------------------- |
| `evoDateIncomplete` | texto com menos caracteres que a máscara | `true`                             |
| `evoDate`           | não é uma data (ex.: 30/02)              | `true`                             |
| `evoDateMin`        | antes de `min`                           | `{ min }` (já no formato do campo) |
| `evoDateMax`        | depois de `max`                          | `{ max }`                          |
| `evoDateDisabled`   | `isDateDisabled` devolveu `true`         | `true`                             |

O erro aparece por baixo do campo **depois de `touched`** (quando o foco sai do campo
e do painel), com `aria-invalid`. Com um campo obrigatório, o erro da data ganha ao
"obrigatório" se há texto. Os validadores entram no controlo por `addValidators`; sem
formulário (`[(value)]`), o campo mostra o mesmo erro depois de perder o foco.

Textos e locale para a aplicação inteira:

```ts
providers: [
  provideEvoDatePickerMessages({
    locale: 'pt-AO',
    today: 'Hoje',
    errors: { evoDate: 'Não é uma data.' },
  }),
];
```

### Locale

O `LOCALE_ID` do Angular é `en-US` a não ser que a aplicação o mude, e misturaria
meses em inglês com as mensagens em português. Por isso o locale por omissão é `pt`
(em `provideEvoDatePickerMessages`), e o input `locale` sobrepõe-no por instância. Os
nomes de meses e dias vêm de `Intl.DateTimeFormat`, sem listas à mão. O primeiro dia da
semana vem do locale (`pt` começa ao domingo); `firstDayOfWeek` fixa-o.

---

## Máscara e texto

A caixa é um `evo-text-field` com `mask` derivada do `format` (`dd/MM/yyyy` →
`00/00/0000`): só aceita dígitos, põe os separadores ao escrever o carácter seguinte,
mantém o cursor ao editar a meio e normaliza o que se cola. Ver "Máscara" no
[README do text-field](../text-field/README.md). Datas por escrito em `yyyy-MM-dd`
também se mascaram (`0000-00-00`).

Datas calculadas sempre com inteiros (ano, mês, dia): nunca `new Date('2026-11-20')`,
que é meia-noite UTC e mostra o dia anterior em fusos negativos. "Hoje" lê-se **ao
abrir** o painel (não ao construir), para não haver diferenças servidor/cliente.

---

## Teclado

| Onde                | Tecla                        | Efeito                                                      |
| ------------------- | ---------------------------- | ----------------------------------------------------------- |
| Campo               | clique, botão do calendário  | abre o painel (**focar com Tab não abre**)                  |
| Campo               | ↓ ou Alt+↓                   | abre e leva o foco ao dia (o seleccionado, ou hoje)         |
| Campo               | Alt+↑                        | fecha                                                       |
| Campo               | Enter                        | confirma; **nunca submete o formulário**                    |
| Painel (dias)       | ← → / ↑ ↓                    | −1/+1 dia, −7/+7 dias; **não mudam o valor**                |
| Painel (dias)       | PageUp / PageDown            | −1/+1 mês (guarda o dia pretendido: 31 → 28 → 31)           |
| Painel (dias)       | Ctrl+PageUp / PageDown       | −1/+1 ano                                                   |
| Painel (dias)       | Home / End                   | início / fim da semana                                      |
| Painel              | Enter / Espaço               | escolhe o dia em foco, fecha e devolve o foco ao campo      |
| Painel              | Escape                       | fecha e devolve o foco ao campo; num modal, **só o painel** |
| Painel (meses/anos) | setas, Home/End, PageUp/Down | movem a célula em foco; Enter escolhe                       |
| Fora                | Tab / clique fora            | fecha, e marca `touched`                                    |

O Tab percorre: campo → botão do calendário → `<` → rótulo → `>` → o dia em foco (um
só, _roving tabindex_) → Hoje → Limpar.

---

## Personalizar

A caixa herda por inteiro os `--evo-text-field-*`/`--evo-input-*` e os botões os
`--evo-button-*`; aqui só o painel. Onde há equivalente no `EvoSelect`, herda dele
(date-picker → select → semântico).

| Token                                            | Controla                         | Herda de                                  |
| ------------------------------------------------ | -------------------------------- | ----------------------------------------- |
| `--evo-date-picker-panel-bg`                     | fundo do painel                  | `--evo-select-panel-bg`                   |
| `--evo-date-picker-panel-border-color`           | borda                            | `--evo-select-panel-border-color`         |
| `--evo-date-picker-panel-radius`                 | raio                             | `--evo-select-panel-radius`               |
| `--evo-date-picker-panel-shadow`                 | sombra                           | `--evo-select-panel-shadow`               |
| `--evo-date-picker-panel-width`                  | largura                          | — (7 colunas + espaço interior)           |
| `--evo-date-picker-panel-padding`                | espaço interior                  | `--evo-space-sm`                          |
| `--evo-date-picker-panel-offset`                 | folga ao campo                   | `--evo-select-panel-offset`               |
| `--evo-date-picker-header-height`                | altura do cabeçalho              | — (`2.25rem`)                             |
| `--evo-date-picker-day-size`                     | altura da célula (dia, mês, ano) | — (`2.5rem`)                              |
| `--evo-date-picker-day-radius`                   | raio dos dias                    | `--evo-radius-sm`                         |
| `--evo-date-picker-day-selected-bg` / `-fg`      | dia seleccionado                 | `--evo-select-option-selected-bg` / `-fg` |
| `--evo-date-picker-day-hover-bg`                 | fundo ao passar o rato           | `--evo-select-option-hover-bg`            |
| `--evo-date-picker-day-today-border-color`       | borda de hoje                    | `--evo-color-primary`                     |
| `--evo-date-picker-day-outside-fg`               | dias de outro mês                | `--evo-color-on-surface-muted`            |
| `--evo-date-picker-day-disabled-fg` / `-opacity` | dia bloqueado                    | `--evo-color-on-surface-muted` / `0.45`   |
| `--evo-date-picker-weekday-fg` / `-font-weight`  | cabeçalhos da semana             | `--evo-color-on-surface-muted` / `600`    |
| `--evo-date-picker-label-fg` / `-font-weight`    | rótulo do mês/ano                | `--evo-color-on-surface` / `600`          |
| `--evo-date-picker-week-number-fg`               | número da semana                 | `--evo-color-on-surface-muted`            |
| `--evo-date-picker-transition-duration`          | fundo dos dias e do rótulo (ms)  | `--evo-duration-fast`                     |

Não há token de `z-index`: o painel é um popover em linha (_top layer_), que o ignora.
Herda os `[evoTokens]` do ancestral sem os copiar.

```html
<evo-date-picker
  [evoTokens]="{ 'date-picker-day-selected-bg': '#0d9488', 'date-picker-day-radius': '9999px' }"
  label="Só esta"
/>
```

No Theme Studio aparece em **Formulário → Date Picker**, com um campo de painel aberto.

---

## Acessibilidade

- O painel é `role="dialog"` com `aria-label`; a grelha dos dias é `role="grid"` com
  `gridcell`, cabeçalhos `th scope="col"` (com `abbr` por extenso) e **`aria-selected`**
  no dia escolhido; hoje leva **`aria-current="date"`**.
- Cada dia é um `<button>` com o **nome completo por `Intl`** ("sexta-feira, 20 de
  novembro de 2026"); um só tem `tabindex="0"` (roving). Dias bloqueados ficam
  focáveis com `aria-disabled="true"` e não se escolhem.
- O botão do calendário tem `aria-haspopup="dialog"`, `aria-expanded` e `aria-controls`;
  os botões `<` `>` e o rótulo têm nome (por mensagens), e o rótulo é `aria-live`.
- O campo de texto **não** é um `combobox` (seria mais API no text-field sem ganho).
- Foco só por teclado com anel de pelo menos 2px; o tema por omissão tem
  `--evo-focus-ring-width: 0px` (ver o checkbox).
- `prefers-reduced-motion` desliga a transição; `forced-colors` usa `Highlight`.
- Limitação: as setas ← → não invertem em `dir="rtl"`; a grelha é sempre de 7 colunas.

---

## Referência: `DateInputWidget` do OOUI (MediaWiki)

Medido ao vivo em `pt.wikibooks.org` (campo "Até à data:", Chrome, locale `pt`).

| Medido                                                                                                              | Decisão                                                                       |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Texto `AAAA-MM-DD` sem máscara; `20/11/2026` lido como ano 2020; texto inválido deixa um valor escondido **antigo** | **corrigido**: máscara forçada; inválido → `null` + erro visível              |
| Vistas dia → mês (12) → ano (20 anos, 2010–2029); o rótulo é o controlo                                             | **igual**                                                                     |
| `<` `>` mudam só o mês visível, não o valor                                                                         | **igual**                                                                     |
| Abre ao **focar** (Tab abre)                                                                                        | **corrigido**: abre por clique, botão ou ↓                                    |
| Setas só com o foco no calendário, e **o valor muda a cada tecla**; Home/End nada; Escape não fecha                 | **corrigido**: dia em foco ≠ valor; Home/End, Ctrl+PageUp/Down, Escape        |
| PageDown de 31 jan → 28 fev → 28 mar                                                                                | **corrigido**: guarda o dia pretendido (→ 31 mar)                             |
| Enter no campo e no _handle_ submete o formulário da página                                                         | **corrigido**: Enter só confirma                                              |
| Dia seleccionado azul-escuro; calendário vira para cima junto à borda e acompanha o scroll                          | **igual** (popover + posições do CDK)                                         |
| `div` sem roles/ARIA; botões sem nome                                                                               | **corrigido**: `dialog` + `grid` + nomes por `Intl`                           |
| Sem `min`/`max`; sem "Hoje"/"Limpar"; semana sempre à segunda                                                       | **acrescentado**: `min`/`max`/`isDateDisabled`, Hoje/Limpar, `firstDayOfWeek` |

Notas da medição: o submit do Enter só se viu um passo depois (a página recarregou), e o
redimensionamento da janela não teve efeito, por isso o "virar para cima" mediu-se com um
espaçador no DOM (válido).

---

## Ficheiros

```
date-picker/
├── evo-date-picker.ts       componente + ControlValueAccessor
├── date-picker.utils.ts     datas em inteiros: ISO, formato→máscara, meses, semana ISO, Intl
├── date-picker.messages.ts  provideEvoDatePickerMessages() (locale incluído)
├── date-picker.css          estilos do painel (só var(--evo-*))
├── date-picker.tokens.ts    metadados para o Theme Studio
├── date-picker.preview.ts   pré-visualização no Studio (não exportado)
├── evo-date-picker.spec.ts, date-picker.utils.spec.ts
├── index.ts
└── README.md
```
