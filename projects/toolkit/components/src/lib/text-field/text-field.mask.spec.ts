import { describe, expect, it } from 'vitest';
import {
  applyMask,
  evoMaskDeleteStep,
  evoMaskFirstSlot,
  evoMaskIsNumeric,
  evoMaskLength,
} from './text-field.mask';

const DATA = '00/00/0000';

describe('applyMask', () => {
  it('só aceita o que o padrão pede e recusa o resto', () => {
    expect(applyMask('2a0', DATA).text).toBe('20');
    expect(applyMask('abc', DATA).text).toBe('');
  });

  it('insere os literais ao escrever o carácter seguinte, não antes', () => {
    expect(applyMask('20', DATA).text).toBe('20');
    expect(applyMask('201', DATA).text).toBe('20/1');
    expect(applyMask('20112026', DATA).text).toBe('20/11/2026');
  });

  it('aceita o separador escrito à mão no sítio certo, e ignora-o noutro', () => {
    expect(applyMask('20/', DATA).text).toBe('20/');
    expect(applyMask('2/', DATA).text).toBe('2');
    expect(applyMask('20/11/2026', DATA).text).toBe('20/11/2026');
  });

  it('corta o excesso', () => {
    expect(applyMask('201120261234', DATA).text).toBe('20/11/2026');
  });

  it('é idempotente', () => {
    for (const t of ['', '2', '20', '20/', '20/1', '20/11/2026']) {
      expect(applyMask(t, DATA).text).toBe(t);
    }
  });

  it('cola uma data noutro formato: aproveita os dígitos, pela ordem em que vêm', () => {
    expect(applyMask('20 11 2026', DATA).text).toBe('20/11/2026');
    // não interpreta o formato de origem: o dd/MM/yyyy recebe os dígitos tal como estão
    expect(applyMask('2026-11-20', DATA).text).toBe('20/26/1120');
  });

  it('mantém o cursor no sítio a escrever no fim e a meio', () => {
    expect(applyMask('201', DATA, 3)).toEqual({ text: '20/1', caret: 4 });
    // "2|0/11" com um 5 inserido antes do 0: raw "250/11", cursor depois do 5
    const r = applyMask('250/11', DATA, 2);
    expect(r.text).toBe('25/01/1');
    expect(r.caret).toBe(2);
  });

  it('suporta letras, alfanuméricos, literais iniciais e escape', () => {
    expect(applyMask('ab12', 'AA-00').text).toBe('ab-12');
    expect(applyMask('a1b2', '****').text).toBe('a1b2');
    expect(applyMask('912345678', '(000) 000 000').text).toBe('(912) 345 678');
    expect(applyMask('7', '\\00').text).toBe('07');
  });
});

describe('máscara: tamanho e tipo', () => {
  it('conta o tamanho com literais, e ignora o escape', () => {
    expect(evoMaskLength(DATA)).toBe(10);
    expect(evoMaskLength('\\0A')).toBe(2);
  });

  it('só é numérica se todos os campos forem dígitos', () => {
    expect(evoMaskIsNumeric(DATA)).toBe(true);
    expect(evoMaskIsNumeric('AA-00')).toBe(false);
    expect(evoMaskIsNumeric('---')).toBe(false);
  });

  it('o primeiro campo vem depois dos literais iniciais', () => {
    expect(evoMaskFirstSlot('(000)')).toBe(1);
    expect(evoMaskFirstSlot(DATA)).toBe(0);
  });
});

describe('evoMaskDeleteStep', () => {
  it('Backspace sobre um separador apaga o dígito antes dele', () => {
    // "20/|11": o cursor estava a 3, o Backspace tirou o "/"
    const r = evoMaskDeleteStep('20/11', 3, 'backward', DATA);
    expect(r.text).toBe('21/1');
    expect(r.caret).toBe(1);
  });

  it('Delete sobre um separador apaga o dígito depois dele', () => {
    const r = evoMaskDeleteStep('20/11', 2, 'forward', DATA);
    expect(r.text).toBe('20/1');
    expect(r.caret).toBe(3);
  });

  it('sem nada a apagar não muda', () => {
    expect(evoMaskDeleteStep('20', 0, 'backward', DATA)).toEqual({ text: '20', caret: 0 });
  });
});
