# EvoRadio — `<evo-radio-group>` + `<evo-radio>`

Escolha única entre várias opções, temável por tokens e editável no Theme Studio.
Um grupo (`evo-radio-group`) com opções por dados (`[options]`) ou projectadas
(`<evo-radio>`). Funciona sozinho, com `[(value)]`, ou num formulário
(`formControlName`, `[formControl]`, `[(ngModel)]`), com **qualquer tipo de
valor**: números chegam ao formulário como números.

```
 Plano                         (label do grupo = nome do radiogroup)
 ◉ Mensal                      escolhido: preenchido + ponto
 ○ Anual        Poupa 15%      não escolhido: só a borda
 ○ Vitalício    (desactivado)

 Com `card`:  ┌──────────────┐ ┌──────────────┐
              │ ◉ Grátis     │ │ ○ Pro        │   o cartão inteiro é a área de clique
              └──────────────┘ └──────────────┘
```

Por baixo são `<input type="radio">` **nativos** que partilham um `name` único
por grupo: as setas, a selecção e a paragem única do Tab vêm do navegador.

---

## Importar

```ts
import { EvoRadio, EvoRadioGroup } from '@evolium-kit/toolkit/components';

@Component({
  imports: [EvoRadioGroup, EvoRadio],
  // … (só EvoRadioGroup, se usar `[options]`)
})
```

---

## API

### `evo-radio-group`

| Nome                          | Tipo                             | Omissão         | Angular   | Descrição                                                                         |
| ----------------------------- | -------------------------------- | --------------- | --------- | --------------------------------------------------------------------------------- |
| `value`                       | `V \| null`                      | `null`          | `model()` | A opção escolhida. Suporta `[(value)]`.                                           |
| `options`                     | `EvoRadioOption<V>[]`            | `[]`            | `input()` | `{ value, label, hint?, disabled? }`. Pode juntar-se a `<evo-radio>` projectados. |
| `compareWith`                 | `(a: V, b: V) => boolean`        | `Object.is`     | `input()` | Como decidir que dois valores são o mesmo (objectos com `id`, …).                 |
| `orientation`                 | `'vertical' \| 'horizontal'`     | `'vertical'`    | `input()` | Disposição das opções.                                                            |
| `size`                        | `'sm' \| 'md' \| 'lg' \| string` | `'md'`          | `input()` | 16 / 20 / 24 px.                                                                  |
| `card`                        | `boolean`                        | `false`         | `input()` | Cada opção como um cartão clicável.                                               |
| `disabled`                    | `boolean`                        | `false`         | `input()` | Desactiva todas as opções.                                                        |
| `readonly`                    | `boolean`                        | `false`         | `input()` | Só de leitura: focável e anunciada (`aria-readonly`), mas não muda.               |
| `required`                    | `boolean \| undefined`           | deduzido        | `input()` | Sem valor, deduz-se de `Validators.required` no controlo.                         |
| `invalid`, `error`            | `boolean`, `string \| null`      | `false`, `null` | `input()` | Estado inválido e erro manual (sobrepõem os do controlo).                         |
| `hint`                        | `string`                         | `''`            | `input()` | Ajuda do grupo, por baixo.                                                        |
| `label`                       | `string`                         | `''`            | `input()` | Título visível; é também o nome acessível do grupo.                               |
| `ariaLabel`, `ariaLabelledby` | `string`                         | `''`            | `input()` | Nome do grupo quando não há `label` visível.                                      |
| `name`                        | `string`                         | por grupo       | `input()` | `name` partilhado pelos radios. Por omissão é único por instância.                |

### `evo-radio`

| Nome        | Tipo      | Omissão | Angular            | Descrição                                                                                   |
| ----------- | --------- | ------- | ------------------ | ------------------------------------------------------------------------------------------- |
| `value`     | `V`       | —       | `input.required()` | O valor que o grupo recebe. **Qualquer tipo** (nunca passa por `input.value`, que é texto). |
| `disabled`  | `boolean` | `false` | `input()`          | Desactiva só esta opção (saltada pelas setas).                                              |
| `label`     | `string`  | `''`    | `input()`          | Texto do rótulo, se não se projectar conteúdo.                                              |
| `hint`      | `string`  | `''`    | `input()`          | Ajuda por baixo, ligada por `aria-describedby`.                                             |
| `ariaLabel` | `string`  | `''`    | `input()`          | Nome quando não há texto visível.                                                           |

Um `<evo-radio>` tem de estar dentro de um `<evo-radio-group>`.

Atributos reflectidos: no grupo, `data-evo-orientation`, `data-evo-size`,
`data-evo-disabled`, `data-evo-invalid`, `data-evo-card`; em cada radio,
`data-evo-size`, `data-evo-checked`, `data-evo-disabled`, `data-evo-readonly`,
`data-evo-card`.

---

## Exemplos

```html
<!-- Projectado -->
<evo-radio-group [(value)]="plano" label="Plano" orientation="horizontal">
  <evo-radio [value]="1">Mensal</evo-radio>
  <evo-radio [value]="12" hint="Poupa 15%">Anual</evo-radio>
</evo-radio-group>

<!-- Por dados, num formulário (o formulário recebe 10, 20 ou 30 — números) -->
<evo-radio-group formControlName="pagamento" label="Pagamento" [options]="formas" />

<!-- Objectos: outra referência com o mesmo id também fica escolhida -->
<evo-radio-group [(value)]="plano" [compareWith]="mesmoId" label="Plano">
  @for (p of planos; track p.id) {
  <evo-radio [value]="p">{{ p.nome }}</evo-radio>
  }
</evo-radio-group>

<!-- Cartões -->
<evo-radio-group [(value)]="escalao" label="Escalão" card orientation="horizontal">
  <evo-radio value="free" hint="Para experimentar">Grátis</evo-radio>
  <evo-radio value="pro" hint="Para equipas">Pro</evo-radio>
</evo-radio-group>
```

```ts
protected readonly formas: EvoRadioOption<number>[] = [
  { value: 10, label: 'Multicaixa Express' },
  { value: 20, label: 'Transferência', hint: '2 dias úteis' },
  { value: 30, label: 'Numerário', disabled: true },
];
protected readonly mesmoId = (a: Plano, b: Plano) => a.id === b.id;
```

**Formulário.** O erro (ex.: `Validators.required`) aparece no grupo depois de
`touched` — que só acontece quando o foco **sai do grupo**, não ao passar de uma
opção para outra —, com `aria-invalid`. Os textos são sobreponíveis:

```ts
providers: [provideEvoRadioMessages({ errors: { required: 'Indique a forma de pagamento.' } })];
```

**Só de leitura.** As setas ainda movem o foco, mas a escolha não muda (o
clique é cancelado e o navegador repõe a opção anterior).

---

## Personalizar

Todos herdam do `--evo-checkbox-*` correspondente, para os dois componentes
ficarem iguais até alguém decidir o contrário (cada token `--evo-radio-*`
sobrepõe o do checkbox só para o radio).

| Token                                   | Controla                  | Herda de                      |
| --------------------------------------- | ------------------------- | ----------------------------- |
| `--evo-radio-size`                      | diâmetro do círculo       | `--evo-checkbox-size`         |
| `--evo-radio-border-color`              | borda                     | `--evo-checkbox-border-color` |
| `--evo-radio-border-width`              | espessura da borda        | `--evo-checkbox-border-width` |
| `--evo-radio-bg`                        | fundo (não escolhido)     | `--evo-checkbox-bg`           |
| `--evo-radio-bg-checked`                | fundo e borda (escolhido) | `--evo-checkbox-bg-checked`   |
| `--evo-radio-dot-color`                 | cor do ponto              | `--evo-checkbox-mark-color`   |
| `--evo-radio-dot-size`                  | ponto, em % do círculo    | — (`40%`)                     |
| `--evo-radio-gap`                       | espaço círculo–rótulo     | `--evo-checkbox-label-gap`    |
| `--evo-radio-card-padding`              | cartão: espaço interior   | `--evo-space-md`              |
| `--evo-radio-card-radius`               | cartão: raio              | `--evo-radius-md`             |
| `--evo-radio-card-border-color`         | cartão: borda             | `--evo-color-border`          |
| `--evo-radio-card-border-color-checked` | cartão: borda (escolhido) | `--evo-color-primary`         |
| `--evo-radio-card-bg-checked`           | cartão: fundo (escolhido) | `--evo-color-primary-soft`    |

O anel de foco (mínimo de 2px; o tema por omissão tem `--evo-focus-ring-width:
0px`), o movimento, a cor do rótulo e a opacidade da desactivada vêm dos
`--evo-focus-ring-*`, `--evo-duration-fast` e `--evo-checkbox-*`.

```html
<evo-radio-group
  [(value)]="x"
  ariaLabel="Cor"
  [evoTokens]="{ 'radio-bg-checked': '#0d9488', 'radio-size': '28px' }"
  >…</evo-radio-group
>
```

No Theme Studio aparece em **Formulário → Radio**.

---

## Acessibilidade

- O grupo é `role="radiogroup"`, nomeado por `label` (`aria-labelledby`),
  `ariaLabel` ou `ariaLabelledby`, com `aria-describedby` (ajuda/erro),
  `aria-invalid`, `aria-required`, `aria-readonly` e `aria-orientation`.
- Radios nativos com o mesmo `name` (único por grupo, mesmo fora de um `<form>`):
  **Tab** entra no grupo (uma só paragem), **↑ ↓ ← →** movem o foco **e
  escolhem**, o fim do grupo volta ao início, as desactivadas são saltadas.
  Medido no Chrome; é comportamento do navegador, não do componente.
- Cada opção tem o `<label>` envolvente; `hint` por `aria-describedby`.
- **Foco visível** só por teclado, com anel de pelo menos 2px; no cartão o anel
  rodeia o cartão todo.
- **Alvo de toque** de pelo menos 44×44 px (pseudo-elemento dentro do `<label>`).
- `prefers-reduced-motion` desliga a animação; `forced-colors` usa `CanvasText`/`Highlight`.

---

## Referência: `Radio`/`RadioGroup` do Joy UI

Medido ao vivo em `v7.mui.com/joy-ui/react-radio-button` e lido na API.

| Medido / lido                                                                                   | Decisão                                                             |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `role="radiogroup"` com `aria-labelledby` (a página de documentação **não** o diz)              | **igual** (medido)                                                  |
| Radios nativos, todos com `tabindex=0`, mesmo `name`; ↓ escolhe e move o foco; Tab sai do grupo | **igual** (medido)                                                  |
| Círculo 20 px com ponto de 10 px (md)                                                           | **igual** (medido)                                                  |
| `value` é texto no DOM (`any` na API, convertido)                                               | **corrigido**: valor genérico + `compareWith`, sem passar pelo DOM  |
| `variant`/`color`, `slots`/`slotProps`, `disableIcon`, `overlay`                                | **deixado de fora**; `overlay` virou `card` (cartão clicável)       |
| Orientação vertical por omissão, horizontal por prop                                            | **igual**                                                           |
| `readOnly` na API                                                                               | **acrescentado e corrigido**: travado de facto, com `aria-readonly` |
| Sem erro automático                                                                             | **acrescentado**: erro do controlo + `provideEvoRadioMessages()`    |
| Setas nos dois eixos: a medição na Joy foi **inconclusiva**                                     | não documentado como "medido"; o comportamento aqui é o nativo      |

---

## Ficheiros

```
radio/
├── evo-radio.ts         EvoRadio + EvoRadioGroup (ControlValueAccessor)
├── radio.css            estilos do radio (só var(--evo-*); `--evo-radio-*` só em variantes)
├── radio-group.css      estilos do grupo
├── radio.messages.ts    provideEvoRadioMessages()
├── radio.tokens.ts      metadados para o Theme Studio
├── radio.preview.ts     pré-visualização no Studio (não exportado)
├── evo-radio.spec.ts    testes (estados, ARIA, formulários, regra 1 + paridade do CSS)
├── index.ts
└── README.md
```
