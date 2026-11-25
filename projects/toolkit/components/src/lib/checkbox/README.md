# EvoCheckbox — `<evo-checkbox>`

Caixa de verificação temável por tokens e editável no Theme Studio: marca ou
desmarca uma opção, com o estado **indeterminado** para um pai que resume vários
filhos. Funciona sozinha, com `[(checked)]`, ou dentro de um formulário
(`formControlName`, `[formControl]`, `[(ngModel)]`, valor `boolean`), e mostra o
erro do controlo sozinha.

```
 desmarcada        marcada          indeterminada       desactivada
 ┌────┐            ┌────┐           ┌────┐              ┌────┐
 │    │ Rótulo     │ ✓  │ Rótulo    │ ─  │ Rótulo       │    │ Rótulo   (50% opacidade)
 └────┘            └────┘           └────┘              └────┘
  checkbox-bg       checkbox-bg-checked (também o indeterminado)
  borda = checkbox-border-*   marca = checkbox-mark-color / -size
  Ajuda ou erro, por baixo do rótulo
```

Por baixo é um `<input type="checkbox">` **nativo**: clicar no texto, o Espaço, o
foco e a validação nativa vêm do navegador.

---

## Importar

```ts
import { EvoCheckbox } from '@evolium-kit/toolkit/components';

@Component({
  imports: [EvoCheckbox],
  // …
})
```

Importa `@angular/forms` (por causa do `ControlValueAccessor`), que a aplicação
criada com `ng new` já traz.

---

## API

| Nome             | Tipo                             | Omissão  | Angular   | Descrição                                                                                |
| ---------------- | -------------------------------- | -------- | --------- | ---------------------------------------------------------------------------------------- |
| `checked`        | `boolean`                        | `false`  | `model()` | Estado. Suporta `[(checked)]`; `(checkedChange)` emite o novo valor.                     |
| `indeterminate`  | `boolean`                        | `false`  | `model()` | Estado "misto" (um traço). Suporta `[(indeterminate)]`. Um clique do utilizador limpa-o. |
| `disabled`       | `boolean`                        | `false`  | `input()` | Desactiva. Aceita o atributo sem valor.                                                  |
| `readonly`       | `boolean`                        | `false`  | `input()` | Só de leitura: continua focável e anunciada (`aria-readonly`), mas não muda.             |
| `required`       | `boolean \| undefined`           | deduzido | `input()` | Sem valor, deduz-se de `Validators.required`/`requiredTrue` no controlo.                 |
| `invalid`        | `boolean`                        | `false`  | `input()` | Força o estado inválido (borda + `aria-invalid`), à parte do controlo.                   |
| `error`          | `string \| null`                 | `null`   | `input()` | Erro manual: sobrepõe o do controlo.                                                     |
| `hint`           | `string`                         | `''`     | `input()` | Ajuda por baixo, ligada por `aria-describedby`. O erro substitui-a enquanto existir.     |
| `label`          | `string`                         | `''`     | `input()` | Texto do rótulo, quando não se projecta conteúdo.                                        |
| `size`           | `'sm' \| 'md' \| 'lg' \| string` | `'md'`   | `input()` | Tamanho da caixa: 16 / 20 / 24 px.                                                       |
| `name`, `value`  | `string`                         | —        | `input()` | `name` e `value` nativos do `<input>` (para um `<form>` clássico).                       |
| `ariaLabel`      | `string`                         | `''`     | `input()` | Nome acessível quando não há texto visível. Com rótulo não é preciso.                    |
| `ariaLabelledby` | `string`                         | `''`     | `input()` | `id` de um rótulo já visível.                                                            |

**Conteúdo projectado:** o texto é o rótulo (e faz parte do `<label>`, por isso
clicar nele alterna). Ícones próprios por slot: `slot="checked-icon"`,
`slot="unchecked-icon"` (só aparece desmarcada) e `slot="indeterminate-icon"`,
em `<svg>` ou `<img>`.

Atributos que o host reflecte, para CSS do projecto ou testes:

| Atributo                 | Quando                                                |
| ------------------------ | ----------------------------------------------------- |
| `data-evo-size`          | sempre (`sm`/`md`/`lg`)                               |
| `data-evo-checked`       | marcada **e** não indeterminada                       |
| `data-evo-indeterminate` | indeterminada                                         |
| `data-evo-disabled`      | desactivada, pelo input **ou** pelo formulário        |
| `data-evo-readonly`      | só de leitura                                         |
| `data-evo-invalid`       | `invalid`, `error` ou erro do controlo (já `touched`) |

---

## Exemplos

### Sozinha

```html
<evo-checkbox [(checked)]="aceito">Aceito os termos</evo-checkbox>
<evo-checkbox [(checked)]="aceito" label="Aceito os termos" hint="Pode mudar isto depois." />
```

### Pai indeterminado e filhos

```html
<evo-checkbox [checked]="todas()" [indeterminate]="algumas()" (checkedChange)="marcarTodas($event)">
  Documentos
</evo-checkbox>
@for (f of filhos(); track f.id) {
<evo-checkbox [checked]="f.marcada" (checkedChange)="marcar(f.id, $event)"
  >{{ f.nome }}</evo-checkbox
>
}
```

```ts
protected readonly todas = computed(() => this.filhos().every((f) => f.marcada));
protected readonly algumas = computed(() => this.filhos().some((f) => f.marcada) && !this.todas());
```

Num clique no pai, o navegador e o componente limpam o "misto" sozinhos; o
`(checkedChange)` diz-lhe para onde ir (marcar ou desmarcar tudo).

### Formulário: obrigatória, com ajuda e erro

```html
<evo-checkbox formControlName="termos" hint="Pode ler os termos a qualquer altura.">
  Aceito os termos
</evo-checkbox>
```

```ts
termos: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
```

Depois de `touched` (sair da caixa ou `markAllAsTouched()`), mostra o erro do
controlo no lugar da ajuda, com `aria-invalid` e `aria-describedby`. Os textos
são sobreponíveis para a aplicação (ou uma rota):

```ts
providers: [provideEvoCheckboxMessages({ errors: { required: 'Tem de aceitar os termos.' } })];
```

Um erro que já traga a mensagem (vinda da API, `{ servidor: 'NIF repetido' }`)
usa-se tal como vem.

### Ícones próprios

```html
<evo-checkbox [(checked)]="favorito">
  <svg slot="checked-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">…</svg>
  Favorito
</evo-checkbox>
```

### Só de leitura

```html
<evo-checkbox readonly [checked]="true">Verificado pelo sistema</evo-checkbox>
```

Um `<input type="checkbox">` nativo ignora `readonly`, por isso o clique e o
Espaço são travados pelo componente. Continua focável e anunciada como só de
leitura. Ao contrário de `disabled`, o formulário continua a ler o valor.

---

## Personalizar

| Token                             | Controla                          | Herda de                      |
| --------------------------------- | --------------------------------- | ----------------------------- |
| `--evo-checkbox-size`             | lado da caixa (todos os tamanhos) | — (`1rem`/`1.25rem`/`1.5rem`) |
| `--evo-checkbox-radius`           | raio da caixa                     | `--evo-radius-sm`             |
| `--evo-checkbox-border-color`     | borda (desmarcada)                | `--evo-color-border-strong`   |
| `--evo-checkbox-border-width`     | espessura da borda                | `--evo-border-width`          |
| `--evo-checkbox-bg`               | fundo desmarcada                  | `--evo-color-surface`         |
| `--evo-checkbox-bg-checked`       | fundo marcada **e** indeterminada | `--evo-color-primary`         |
| `--evo-checkbox-mark-color`       | cor do visto/traço                | `--evo-color-on-primary`      |
| `--evo-checkbox-mark-size`        | tamanho da marca, em % da caixa   | — (`75%`)                     |
| `--evo-checkbox-label-gap`        | espaço caixa–rótulo               | `--evo-space-sm`              |
| `--evo-checkbox-label-color`      | cor do rótulo                     | `--evo-color-on-surface`      |
| `--evo-checkbox-disabled-opacity` | opacidade quando desactivada      | — (`0.5`)                     |

Reaproveitados sem token próprio: o anel de foco (`--evo-focus-ring-*`, com um
mínimo de 2px — o tema por omissão tem `--evo-focus-ring-width: 0px`, e sem o
mínimo uma caixa focada por teclado não teria indicador), o movimento
(`--evo-duration-fast`, `--evo-easing`), a cor de erro (`--evo-color-danger`) e
a cor da ajuda/erro (`--evo-field-hint-fg`/`--evo-field-error-fg`).

**Tamanho.** `sm`/`lg` declaram `--evo-checkbox-size` dentro de
`@layer evo.variants`; o `md` é o fallback do `var()`. Por isso um
`--evo-checkbox-size` no `:root` ou em `[evoTokens]` aplica-se a **todos** os
tamanhos (fora de camada, vence a camada das variantes).

```html
<evo-checkbox
  [evoTokens]="{ 'checkbox-bg-checked': '#0d9488', 'checkbox-radius': '9999px', 'checkbox-size': '28px' }"
>
  Verde, redonda, 28px
</evo-checkbox>
```

O `--evo-radio-*` herda destes (`checkbox-size`, `-border-*`, `-bg`, `-bg-checked`,
`-mark-color`, `-label-gap`): mudar um token do checkbox muda também o radio,
salvo se o radio definir o seu.

No Theme Studio aparece em **Formulário → Checkbox**.

---

## Acessibilidade

- `<input type="checkbox">` nativo: **Tab** chega, **Espaço** alterna, **Enter não
  faz nada** (como qualquer checkbox nativo).
- Estado misto pela propriedade nativa `indeterminate` do `<input>`, que o
  navegador anuncia como "misto". **Não** se põe `aria-checked` (não é para um
  `<input type="checkbox">` nativo).
- Nome pelo `<label>` envolvente; sem texto visível, `ariaLabel`/`ariaLabelledby`.
- `aria-describedby` → ajuda ou erro; `aria-invalid` no erro; `aria-readonly` só
  de leitura; `required` nativo.
- **Foco visível** só por teclado (`:focus-visible`), com anel de pelo menos 2px.
- **Alvo de toque** de pelo menos 44×44 px: um pseudo-elemento alarga a área
  clicável só no que ficar abaixo, e está dentro do `<label>`.
- `prefers-reduced-motion` desliga a animação; em `forced-colors` usa
  `CanvasText`/`Highlight`.
- Limitação: o conteúdo projectado deve ser texto/inline; elementos interactivos
  (links) dentro do rótulo ficam dentro do `<label>`, por isso clicar neles
  também alterna. Ponha-os fora (ex.: na ajuda de uma linha à parte).

---

## Referência: `Checkbox` do Joy UI

Medido ao vivo em `v7.mui.com/joy-ui/react-checkbox` (Chrome, tema escuro) e
lido na API. Resultado:

| Medido / lido                                                                                             | Decisão                                                             |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `<input type="checkbox">` nativo; clicar no rótulo alterna e dá-lhe o foco                                | **igual** (medido)                                                  |
| Espaço alterna; Enter não                                                                                 | **igual** (medido)                                                  |
| Caixa 16 / 20 / 24 px (sm/md/lg), raio 4 px, rótulo 14/16 px                                              | **igual** nos tamanhos e no raio (medido)                           |
| Foco: contorno de 1.6 px à volta de **caixa + rótulo**                                                    | **diferente**: o anel rodeia só a caixa (o rótulo é texto)          |
| Indeterminado: `aria-checked="mixed"` no `<input>`, mas a propriedade nativa `indeterminate` fica `false` | **corrigido**: põe a propriedade nativa e nunca `aria-checked`      |
| `variant` (solid/soft/outlined/plain) e `color`                                                           | **deixado de fora** (tokens cobrem o aspecto)                       |
| `disableIcon`, `overlay` (contentor clicável), `slots`/`slotProps`                                        | **deixado de fora**                                                 |
| `readOnly` na API                                                                                         | **acrescentado e corrigido**: travado de facto, com `aria-readonly` |
| `label`, `required`, `name`, `value`, `checkedIcon`/`uncheckedIcon`/`indeterminateIcon`                   | **mantido** (ícones por slot)                                       |
| Ajuda por `FormHelperText` com `aria-describedby`                                                         | **mantido**: `hint`; **acrescentado**: erro automático do controlo  |

---

## Ficheiros

```
checkbox/
├── evo-checkbox.ts        componente + ControlValueAccessor
├── checkbox.css           estilos (só var(--evo-*), sem declarar --evo-checkbox-* fora de variantes)
├── checkbox.messages.ts   provideEvoCheckboxMessages()
├── checkbox.tokens.ts     metadados para o Theme Studio
├── checkbox.preview.ts    pré-visualização no Studio (não exportado)
├── evo-checkbox.spec.ts   testes (estados, ARIA, formulários, regra 1 do CSS)
├── index.ts
└── README.md
```
