/**
 * Datas do `EvoDatePicker`, em aritmética de inteiros (ano, mês, dia): nunca se
 * lê `new Date('2026-11-20')`, que é meia-noite UTC e mostra o dia anterior em
 * fusos negativos. O `Date` só serve, em UTC, para o dia da semana e para o
 * `Intl` — que recebe sempre `timeZone: 'UTC'`.
 */

/** Uma data sem hora nem fuso. `m` vai de 1 a 12. */
export interface EvoDateParts {
  readonly y: number;
  readonly m: number;
  readonly d: number;
}

export const evoDate = (y: number, m: number, d: number): EvoDateParts => ({ y, m, d });

/** Só aceita `AAAA-MM-DD`, e só se a data existir. */
export function parseIsoDate(texto: string | null | undefined): EvoDateParts | null {
  if (typeof texto !== 'string') return null;
  const achado = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!achado) return null;
  const data = evoDate(Number(achado[1]), Number(achado[2]), Number(achado[3]));
  return dataExiste(data) ? data : null;
}

export function toIsoDate(d: EvoDateParts): string {
  return `${String(d.y).padStart(4, '0')}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function dataExiste(d: EvoDateParts): boolean {
  return (
    d.y >= 1 && d.y <= 9999 && d.m >= 1 && d.m <= 12 && d.d >= 1 && d.d <= daysInMonth(d.y, d.m)
  );
}

export function compareDates(a: EvoDateParts, b: EvoDateParts): number {
  return a.y - b.y || a.m - b.m || a.d - b.d;
}

export const sameDate = (a: EvoDateParts | null, b: EvoDateParts | null): boolean =>
  !!a && !!b && compareDates(a, b) === 0;

/** 0 = domingo … 6 = sábado. */
export function dayOfWeek(d: EvoDateParts): number {
  return new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();
}

function deUtc(t: number): EvoDateParts {
  const x = new Date(t);
  return evoDate(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate());
}

export function addDays(d: EvoDateParts, n: number): EvoDateParts {
  return deUtc(Date.UTC(d.y, d.m - 1, d.d + n));
}

/**
 * Soma meses. O dia é o **pretendido** (`dia`), cortado ao fim do mês de chegada:
 * 31 de Janeiro + 1 mês = 28 de Fevereiro, e mais um mês com o pretendido 31 dá
 * 31 de Março (e não 28).
 */
export function addMonths(d: EvoDateParts, n: number, dia: number = d.d): EvoDateParts {
  const total = d.y * 12 + (d.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = (((total % 12) + 12) % 12) + 1;
  return evoDate(y, m, Math.min(dia, daysInMonth(y, m)));
}

/** Semana ISO (a que contém a quinta-feira), de 1 a 53. */
export function isoWeek(d: EvoDateParts): number {
  const quinta = Date.UTC(d.y, d.m - 1, d.d + 3 - ((dayOfWeek(d) + 6) % 7));
  const inicioAno = Date.UTC(new Date(quinta).getUTCFullYear(), 0, 1);
  return 1 + Math.floor((quinta - inicioAno) / 604_800_000);
}

/**
 * Primeiro dia da semana do locale (0 = domingo … 6 = sábado). O `Intl` só o
 * diz em alguns navegadores (`getWeekInfo()`/`weekInfo`); sem ele, segunda-feira.
 */
export function localeFirstDay(locale: string): number {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    const info = l.getWeekInfo?.() ?? l.weekInfo;
    if (info && typeof info.firstDay === 'number') return info.firstDay % 7;
  } catch {
    // locale inválido: cai na segunda-feira
  }
  return 1;
}

// ----------------------------------------------------------------- formato

export type EvoDateToken = { readonly token: 'dd' | 'MM' | 'yyyy' } | { readonly literal: string };

/**
 * Lê um formato como `dd/MM/yyyy`: `dd`, `MM` e `yyyy` são o dia, o mês e o
 * ano (por qualquer ordem); o resto são separadores literais.
 */
export function parseDateFormat(formato: string): EvoDateToken[] {
  const tokens: EvoDateToken[] = [];
  let i = 0;
  while (i < formato.length) {
    const resto = formato.slice(i);
    const achado = /^(yyyy|MM|dd)/.exec(resto);
    if (achado) {
      tokens.push({ token: achado[1] as 'dd' | 'MM' | 'yyyy' });
      i += achado[1].length;
    } else {
      const ultimo = tokens[tokens.length - 1];
      if (ultimo && 'literal' in ultimo)
        tokens[tokens.length - 1] = { literal: ultimo.literal + formato[i] };
      else tokens.push({ literal: formato[i] });
      i++;
    }
  }
  return tokens;
}

/** O formato como máscara do `EvoTextField`: `dd/MM/yyyy` → `00/00/0000`. */
export function dateFormatToMask(formato: string): string {
  return parseDateFormat(formato)
    .map((t) => {
      if ('literal' in t) return t.literal.replace(/[0A*\\]/g, '\\$&');
      return t.token === 'yyyy' ? '0000' : '00';
    })
    .join('');
}

export function formatDate(d: EvoDateParts, formato: string): string {
  return parseDateFormat(formato)
    .map((t) => {
      if ('literal' in t) return t.literal;
      if (t.token === 'dd') return String(d.d).padStart(2, '0');
      if (t.token === 'MM') return String(d.m).padStart(2, '0');
      return String(d.y).padStart(4, '0');
    })
    .join('');
}

/** Lê um texto **completo** no formato; `null` se não bate certo ou a data não existe. */
export function parseDateText(texto: string, formato: string): EvoDateParts | null {
  const tokens = parseDateFormat(formato);
  let resto = texto;
  const partes: Record<string, number> = {};
  for (const t of tokens) {
    if ('literal' in t) {
      if (!resto.startsWith(t.literal)) return null;
      resto = resto.slice(t.literal.length);
    } else {
      const n = t.token === 'yyyy' ? 4 : 2;
      const trecho = resto.slice(0, n);
      if (trecho.length < n || !/^\d+$/.test(trecho)) return null;
      partes[t.token] = Number(trecho);
      resto = resto.slice(n);
    }
  }
  if (resto.length) return null;
  const data = evoDate(partes['yyyy'] ?? 0, partes['MM'] ?? 0, partes['dd'] ?? 0);
  return dataExiste(data) ? data : null;
}

// ------------------------------------------------------------------ grelha

export interface EvoDateCell {
  readonly date: EvoDateParts;
  /** `true` nos dias que são do mês anterior ou seguinte. */
  readonly outside: boolean;
}

/** 6 semanas de 7 dias a começar em `primeiroDia`, com o mês `y`/`m` lá dentro. */
export function monthGrid(y: number, m: number, primeiroDia: number): EvoDateCell[][] {
  const primeiro = evoDate(y, m, 1);
  const recuo = (dayOfWeek(primeiro) - primeiroDia + 7) % 7;
  const inicio = addDays(primeiro, -recuo);
  const semanas: EvoDateCell[][] = [];
  for (let s = 0; s < 6; s++) {
    const linha: EvoDateCell[] = [];
    for (let d = 0; d < 7; d++) {
      const data = addDays(inicio, s * 7 + d);
      linha.push({ date: data, outside: data.m !== m || data.y !== y });
    }
    semanas.push(linha);
  }
  return semanas;
}

/** O primeiro ano da vista de anos (20 anos, ex.: 2010–2029 para 2027). */
export function yearBlockStart(y: number): number {
  return Math.floor(y / 10) * 10 - 10;
}

// -------------------------------------------------------------------- Intl

const utc = (d: EvoDateParts) => new Date(Date.UTC(d.y, d.m - 1, d.d));

export function monthName(locale: string, m: number, estilo: 'long' | 'short' = 'long'): string {
  return new Intl.DateTimeFormat(locale, { month: estilo, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2000, m - 1, 1)),
  );
}

export function monthYearLabel(locale: string, y: number, m: number): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

/** "sexta-feira, 20 de novembro de 2026": o nome acessível de um dia. */
export function fullDateLabel(locale: string, d: EvoDateParts): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(utc(d));
}

/** Os 7 dias da semana (curto e por extenso), a começar em `primeiroDia`. */
export function weekdayNames(
  locale: string,
  primeiroDia: number,
): { short: string; long: string }[] {
  const curto = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const longo = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
  // 2000-01-02 foi um domingo.
  return Array.from({ length: 7 }, (_, i) => {
    const dia = new Date(Date.UTC(2000, 0, 2 + ((primeiroDia + i) % 7)));
    return { short: curto.format(dia), long: longo.format(dia) };
  });
}
