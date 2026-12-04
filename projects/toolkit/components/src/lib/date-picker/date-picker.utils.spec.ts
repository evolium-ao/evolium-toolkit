import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dateFormatToMask,
  dayOfWeek,
  daysInMonth,
  evoDate,
  formatDate,
  isoWeek,
  localeFirstDay,
  monthGrid,
  parseDateText,
  parseIsoDate,
  toIsoDate,
  weekdayNames,
  yearBlockStart,
} from './date-picker.utils';

describe('ISO e existência', () => {
  it('só aceita AAAA-MM-DD de datas que existem', () => {
    expect(parseIsoDate('2026-11-20')).toEqual(evoDate(2026, 11, 20));
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('2026-1-5')).toBeNull();
    expect(parseIsoDate('20/11/2026')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
    expect(toIsoDate(evoDate(2026, 1, 5))).toBe('2026-01-05');
  });

  it('anos bissextos', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
  });
});

describe('aritmética', () => {
  it('soma dias atravessando meses e anos, sem depender do fuso', () => {
    expect(addDays(evoDate(2026, 12, 31), 1)).toEqual(evoDate(2027, 1, 1));
    expect(addDays(evoDate(2026, 3, 1), -1)).toEqual(evoDate(2026, 2, 28));
    expect(addDays(evoDate(2026, 11, 20), 7)).toEqual(evoDate(2026, 11, 27));
  });

  it('soma meses e corta ao fim do mês, mas guarda o dia pretendido', () => {
    const jan31 = evoDate(2026, 1, 31);
    const fev = addMonths(jan31, 1);
    expect(fev).toEqual(evoDate(2026, 2, 28));
    expect(addMonths(fev, 1, 31)).toEqual(evoDate(2026, 3, 31));
    expect(addMonths(evoDate(2026, 12, 15), 1)).toEqual(evoDate(2027, 1, 15));
    expect(addMonths(evoDate(2026, 1, 15), -1)).toEqual(evoDate(2025, 12, 15));
    expect(addMonths(evoDate(2026, 5, 15), 12)).toEqual(evoDate(2027, 5, 15));
  });

  it('dia da semana e semana ISO', () => {
    expect(dayOfWeek(evoDate(2026, 11, 20))).toBe(5); // sexta
    expect(isoWeek(evoDate(2026, 1, 1))).toBe(1);
    expect(isoWeek(evoDate(2026, 12, 31))).toBe(53);
    expect(isoWeek(evoDate(2027, 1, 1))).toBe(53);
  });
});

describe('formato e máscara', () => {
  it('formato → máscara', () => {
    expect(dateFormatToMask('dd/MM/yyyy')).toBe('00/00/0000');
    expect(dateFormatToMask('yyyy-MM-dd')).toBe('0000-00-00');
    expect(dateFormatToMask('dd.MM.yyyy')).toBe('00.00.0000');
  });

  it('formata e lê no mesmo formato', () => {
    expect(formatDate(evoDate(2026, 11, 20), 'dd/MM/yyyy')).toBe('20/11/2026');
    expect(formatDate(evoDate(2026, 1, 5), 'yyyy-MM-dd')).toBe('2026-01-05');
    expect(parseDateText('20/11/2026', 'dd/MM/yyyy')).toEqual(evoDate(2026, 11, 20));
    expect(parseDateText('2026-11-20', 'yyyy-MM-dd')).toEqual(evoDate(2026, 11, 20));
  });

  it('um texto incompleto, fora do formato ou impossível não é uma data', () => {
    expect(parseDateText('20/11/202', 'dd/MM/yyyy')).toBeNull();
    expect(parseDateText('20-11-2026', 'dd/MM/yyyy')).toBeNull();
    expect(parseDateText('30/02/2026', 'dd/MM/yyyy')).toBeNull();
    expect(parseDateText('20/11/2026 ', 'dd/MM/yyyy')).toBeNull();
  });
});

describe('grelha e nomes', () => {
  it('o mês ocupa 6 semanas de 7 dias, a começar no primeiro dia pedido', () => {
    const g = monthGrid(2026, 11, 1); // segunda
    expect(g.length).toBe(6);
    expect(g.every((s) => s.length === 7)).toBe(true);
    expect(g[0][0].date).toEqual(evoDate(2026, 10, 26)); // 1 nov 2026 é domingo
    expect(g[0][0].outside).toBe(true);
    expect(g[0][6].date).toEqual(evoDate(2026, 11, 1));
    expect(g[0][6].outside).toBe(false);
    const dom = monthGrid(2026, 11, 0);
    expect(dom[0][0].date).toEqual(evoDate(2026, 11, 1));
  });

  it('a vista de anos tem 20 anos e conhece o ano seleccionado', () => {
    expect(yearBlockStart(2027)).toBe(2010);
    expect(yearBlockStart(2030)).toBe(2020);
    expect(yearBlockStart(2020)).toBe(2010);
  });

  it('nomes pelo Intl, sem listas à mão', () => {
    const dias = weekdayNames('pt', 1);
    expect(dias.length).toBe(7);
    expect(dias[0].long.toLowerCase()).toContain('segunda');
    expect(dias[6].long.toLowerCase()).toContain('domingo');
    expect(weekdayNames('pt', 0)[0].long.toLowerCase()).toContain('domingo');
  });

  it('o primeiro dia da semana tem um valor por omissão e aceita locales estranhos', () => {
    expect(localeFirstDay('pt')).toBeGreaterThanOrEqual(0);
    expect(localeFirstDay('pt')).toBeLessThanOrEqual(6);
    expect(localeFirstDay('isto-nao-e-locale')).toBe(1);
  });
});
