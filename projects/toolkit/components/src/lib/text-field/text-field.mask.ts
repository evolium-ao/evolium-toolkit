/**
 * Máscara de texto, em função pura (sem DOM): é o que o `mask` do `EvoTextField`
 * usa a cada tecla, e o que o `EvoDatePicker` usa para forçar `dd/MM/yyyy`.
 *
 * Padrão (`mask`):
 *
 * | Carácter | Aceita                              |
 * | -------- | ----------------------------------- |
 * | `0`      | um dígito                           |
 * | `A`      | uma letra (com acentos)             |
 * | `*`      | uma letra ou um dígito              |
 * | `\x`     | o carácter `x` literal (ex.: `\0`)  |
 * | outro    | literal (ex.: `/`, `-`, `(`, ` `)   |
 *
 * Os literais inserem-se **ao escrever o carácter seguinte** (e não logo a seguir
 * ao anterior): "20" fica "20", e "201" fica "20/1". Assim o Backspace não luta
 * contra um separador que o campo volta a pôr.
 */
export interface EvoMaskResult {
  /** O texto já com a máscara. */
  readonly text: string;
  /** Onde o cursor fica nesse texto. */
  readonly caret: number;
}

type Slot =
  | { readonly kind: 'slot'; readonly classe: '0' | 'A' | '*' }
  | { readonly kind: 'literal'; readonly ch: string };

const LETRA = /\p{L}/u;
const DIGITO = /\p{Nd}/u;

function aceita(classe: '0' | 'A' | '*', ch: string): boolean {
  if (classe === '0') return DIGITO.test(ch);
  if (classe === 'A') return LETRA.test(ch);
  return DIGITO.test(ch) || LETRA.test(ch);
}

const cache = new Map<string, readonly Slot[]>();

function analisar(mask: string): readonly Slot[] {
  const guardado = cache.get(mask);
  if (guardado) return guardado;
  const slots: Slot[] = [];
  for (let i = 0; i < mask.length; i++) {
    const ch = mask[i];
    if (ch === '\\' && i + 1 < mask.length) {
      slots.push({ kind: 'literal', ch: mask[++i] });
    } else if (ch === '0' || ch === 'A' || ch === '*') {
      slots.push({ kind: 'slot', classe: ch });
    } else {
      slots.push({ kind: 'literal', ch });
    }
  }
  cache.set(mask, slots);
  return slots;
}

/** Tamanho do texto com a máscara completa (para o `maxlength`). */
export function evoMaskLength(mask: string): number {
  return analisar(mask).length;
}

/** `true` se a máscara só aceita dígitos (então o teclado móvel pode ser numérico). */
export function evoMaskIsNumeric(mask: string): boolean {
  const slots = analisar(mask);
  const campos = slots.filter((s) => s.kind === 'slot');
  return campos.length > 0 && campos.every((s) => s.classe === '0');
}

/** O texto completo da máscara quando só há literais até ao primeiro campo, ex.: `(` em `(00)`. */
function inicio(slots: readonly Slot[]): number {
  return slots.findIndex((s) => s.kind === 'slot');
}

/**
 * Aplica a máscara a `raw` (o que o `<input>` tem depois de uma edição), com o
 * cursor em `caret` (índice em `raw`). Idempotente: aplicar a um texto já
 * mascarado devolve o mesmo texto.
 */
export function applyMask(raw: string, mask: string, caret: number = raw.length): EvoMaskResult {
  const slots = analisar(mask);
  const total = slots.length;
  let texto = '';
  let p = 0; // posição no padrão
  let cursor = -1;
  const caracteres = Array.from(raw);
  // `caret` conta unidades UTF-16; converte para índice de carácter.
  const alvo = Array.from(raw.slice(0, Math.max(0, Math.min(caret, raw.length)))).length;

  for (let i = 0; i <= caracteres.length; i++) {
    if (i === alvo) cursor = texto.length;
    if (i === caracteres.length) break;
    if (p >= total) continue; // máscara cheia: o resto é ignorado
    const ch = caracteres[i];

    // Literais pendentes: só se escrevem quando vem um carácter que os pede, ou o próprio literal.
    let q = p;
    while (q < total && slots[q].kind === 'literal') {
      const lit = slots[q] as { kind: 'literal'; ch: string };
      if (ch === lit.ch) {
        // O utilizador escreveu o separador: aceita-se (e os anteriores pendentes com ele).
        for (let k = p; k <= q; k++) texto += (slots[k] as { ch: string }).ch;
        p = q + 1;
        q = -1;
        break;
      }
      q++;
    }
    if (q === -1) continue;

    // Depois dos literais pendentes vem um campo: o carácter tem de caber nele.
    if (q < total && slots[q].kind === 'slot') {
      const campo = slots[q] as { kind: 'slot'; classe: '0' | 'A' | '*' };
      if (aceita(campo.classe, ch)) {
        for (let k = p; k < q; k++) texto += (slots[k] as { ch: string }).ch;
        texto += ch;
        p = q + 1;
      }
      // senão: carácter recusado (é ignorado)
    }
  }
  if (cursor < 0) cursor = texto.length;
  return { text: texto, caret: cursor };
}

/**
 * Um Backspace/Delete que só apagou um literal (ex.: o `/` de "20/|11") não
 * muda o texto depois de reaplicada a máscara, e o cursor ficava preso. Esta
 * função apaga em vez disso o carácter de campo mais próximo, antes (`backward`)
 * ou depois (`forward`) do cursor, e reaplica a máscara.
 *
 * @param anterior o texto antes da edição (já com a máscara)
 * @param caret    o cursor, em `anterior`, onde o apagar começou
 */
export function evoMaskDeleteStep(
  anterior: string,
  caret: number,
  direcao: 'backward' | 'forward',
  mask: string,
): EvoMaskResult {
  const slots = analisar(mask);
  const chars = Array.from(anterior);
  let i = direcao === 'backward' ? caret - 1 : caret;
  // Salta os literais até um carácter de campo.
  while (i >= 0 && i < chars.length && slots[i]?.kind === 'literal') {
    i += direcao === 'backward' ? -1 : 1;
  }
  if (i < 0 || i >= chars.length) return { text: anterior, caret };
  const restante = [...chars.slice(0, i), ...chars.slice(i + 1)].join('');
  return applyMask(restante, mask, i);
}

/** Primeiro índice onde se pode escrever (depois de literais iniciais, como o `(` de `(00)`). */
export function evoMaskFirstSlot(mask: string): number {
  return Math.max(0, inicio(analisar(mask)));
}
