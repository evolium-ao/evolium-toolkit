import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';
import { EvoTextField } from './evo-text-field';

@Component({
  imports: [EvoTextField, ReactiveFormsModule],
  template: `
    <evo-text-field
      id="a"
      [formControl]="controlo"
      label="Data"
      [mask]="mascara()"
      [type]="tipo()"
      [maxlength]="maximo()"
    />
    <evo-text-field id="b" [(value)]="livre" label="Livre" mask="(000) 000 000" type="tel" />
  `,
})
class Anfitriao {
  readonly controlo = new FormControl('', { nonNullable: true });
  readonly mascara = signal('00/00/0000');
  readonly tipo = signal('text');
  readonly maximo = signal<number | null>(null);
  readonly livre = signal('');
}

/** O que o navegador faz ao premir uma tecla: altera o `value`, põe o cursor e dispara `input`. */
function escrever(el: HTMLInputElement, texto: string, cursor: number, inputType = 'insertText') {
  el.value = texto;
  el.setSelectionRange(cursor, cursor);
  el.dispatchEvent(new InputEvent('input', { inputType, bubbles: true }));
}

/** Escreve carácter a carácter no fim, como um utilizador. */
function teclar(el: HTMLInputElement, texto: string) {
  for (const ch of texto) {
    const novo = el.value + ch;
    escrever(el, novo, novo.length);
  }
}

describe('EvoTextField — mask', () => {
  let f: ReturnType<typeof TestBed.createComponent<Anfitriao>>;
  let a: HTMLInputElement;
  let b: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Anfitriao] }).compileComponents();
    f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    a = f.nativeElement.querySelector('#a input');
    b = f.nativeElement.querySelector('#b input');
  });

  it('escrever dígitos põe os separadores ao escrever o seguinte, e o formulário recebe o texto mascarado', () => {
    teclar(a, '20');
    expect(a.value).toBe('20');
    teclar(a, '1');
    expect(a.value).toBe('20/1');
    teclar(a, '12026');
    expect(a.value).toBe('20/11/2026');
    expect(f.componentInstance.controlo.value).toBe('20/11/2026');
  });

  it('um carácter recusado não fica à vista: o campo volta ao texto anterior', () => {
    teclar(a, '20');
    escrever(a, '20x', 3);
    expect(a.value).toBe('20');
    escrever(a, '20/11/2026' + '9', 11);
    expect(a.value).toBe('20/11/2026');
    expect(f.componentInstance.controlo.value).toBe('20/11/2026');
  });

  it('tira o maxlength e o inputmode da máscara, e deixa o utilizador sobrepô-los', () => {
    expect(a.getAttribute('maxlength')).toBe('10');
    expect(a.getAttribute('inputmode')).toBe('numeric');
    expect(b.getAttribute('maxlength')).toBe('13');

    f.componentInstance.maximo.set(4);
    f.detectChanges();
    expect(a.getAttribute('maxlength')).toBe('4');
  });

  it('Backspace sobre um separador apaga o dígito antes dele (o cursor não fica preso)', () => {
    teclar(a, '20112026');
    // "20/|11/2026" e Backspace: o navegador tira o "/" e deixa o cursor em 2
    a.setSelectionRange(3, 3);
    escrever(a, '2011/2026', 2, 'deleteContentBackward');
    expect(a.value).toBe('21/12/026');
    expect(a.selectionStart).toBe(1);
  });

  it('Delete sobre um separador apaga o dígito depois dele', () => {
    teclar(a, '2011');
    a.setSelectionRange(2, 2);
    escrever(a, '2011', 2, 'deleteContentForward');
    expect(a.value).toBe('20/1');
  });

  it('colar normaliza: aproveita os dígitos', () => {
    escrever(a, '20 11 2026', 10, 'insertFromPaste');
    expect(a.value).toBe('20/11/2026');
  });

  it('um valor escrito de fora (writeValue/reset) também se mostra com a máscara', () => {
    f.componentInstance.controlo.setValue('20112026');
    f.detectChanges();
    expect(a.value).toBe('20/11/2026');
    f.componentInstance.controlo.reset();
    f.detectChanges();
    expect(a.value).toBe('');
  });

  it('é ignorada em tipos que não são de texto (number não tem setSelectionRange)', () => {
    f.componentInstance.tipo.set('number');
    f.detectChanges();
    a = f.nativeElement.querySelector('#a input');
    expect(a.type).toBe('number');
    expect(a.hasAttribute('maxlength')).toBe(false);
    expect(a.getAttribute('inputmode')).toBeNull();
  });

  it('funciona com [(value)] e com literais iniciais', () => {
    teclar(b, '912345678');
    expect(b.value).toBe('(912) 345 678');
    expect(f.componentInstance.livre()).toBe('(912) 345 678');
  });
});
