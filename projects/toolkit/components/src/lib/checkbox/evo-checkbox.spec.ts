import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';
import { provideEvoCheckboxMessages } from './checkbox.messages';
import { EvoCheckbox } from './evo-checkbox';

@Component({
  imports: [EvoCheckbox],
  template: `
    <evo-checkbox
      [(checked)]="marcada"
      [(indeterminate)]="mista"
      [disabled]="desactivada()"
      [readonly]="leitura()"
      [size]="tamanho()"
      hint="Ajuda"
      >Aceito</evo-checkbox
    >
  `,
})
class Anfitriao {
  readonly marcada = signal(false);
  readonly mista = signal(false);
  readonly desactivada = signal(false);
  readonly leitura = signal(false);
  readonly tamanho = signal('md');
}

@Component({
  imports: [EvoCheckbox, ReactiveFormsModule],
  template: `<evo-checkbox [formControl]="controlo">Termos</evo-checkbox>`,
})
class AnfitriaoForm {
  readonly controlo = new FormControl(false, { nonNullable: true });
}

@Component({
  imports: [EvoCheckbox],
  template: `<evo-checkbox ariaLabel="Seleccionar linha" />`,
})
class SemRotulo {}

const input = (f: { nativeElement: HTMLElement }) =>
  f.nativeElement.querySelector('input') as HTMLInputElement;

/** O Espaço dispara um `click` no `<input>`: é o que o navegador faz. */
const clicar = (el: HTMLElement) => el.click();

describe('EvoCheckbox', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EvoCheckbox, Anfitriao, AnfitriaoForm, SemRotulo],
    }).compileComponents();
  });

  it('aplica a classe base e desenha um <input type=checkbox> sem aria-checked', () => {
    const f = TestBed.createComponent(EvoCheckbox);
    f.detectChanges();
    expect(f.nativeElement.classList.contains('evo-checkbox')).toBe(true);
    const i = input(f);
    expect(i.type).toBe('checkbox');
    expect(i.checked).toBe(false);
    expect(i.hasAttribute('aria-checked')).toBe(false);
  });

  it('o rótulo projectado envolve o input: clicar no texto alterna', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const texto = f.nativeElement.querySelector('.evo-checkbox__label') as HTMLElement;
    clicar(texto);
    f.detectChanges();
    expect(f.componentInstance.marcada()).toBe(true);
    expect(input(f).checked).toBe(true);
    expect(f.nativeElement.querySelector('evo-checkbox').hasAttribute('data-evo-checked')).toBe(
      true,
    );
    clicar(texto);
    f.detectChanges();
    expect(f.componentInstance.marcada()).toBe(false);
    expect(f.nativeElement.querySelector('evo-checkbox').hasAttribute('data-evo-checked')).toBe(
      false,
    );
  });

  it('reflecte o tamanho e sai ao voltar a md', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.tamanho.set('lg');
    f.detectChanges();
    const host = f.nativeElement.querySelector('evo-checkbox') as HTMLElement;
    expect(host.getAttribute('data-evo-size')).toBe('lg');
    f.componentInstance.tamanho.set('md');
    f.detectChanges();
    expect(host.getAttribute('data-evo-size')).toBe('md');
  });

  it('indeterminado: põe a propriedade nativa, não usa aria-checked, e um clique limpa-o', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.mista.set(true);
    f.detectChanges();
    const i = input(f);
    const host = f.nativeElement.querySelector('evo-checkbox') as HTMLElement;
    expect(i.indeterminate).toBe(true);
    expect(i.hasAttribute('aria-checked')).toBe(false);
    expect(host.hasAttribute('data-evo-indeterminate')).toBe(true);
    expect(host.hasAttribute('data-evo-checked')).toBe(false);

    clicar(i);
    f.detectChanges();
    expect(f.componentInstance.mista()).toBe(false);
    expect(f.componentInstance.marcada()).toBe(true);
    expect(i.indeterminate).toBe(false);
    expect(host.hasAttribute('data-evo-indeterminate')).toBe(false);
    expect(host.hasAttribute('data-evo-checked')).toBe(true);
  });

  it('desactivada: o input fica disabled e o atributo sai ao reactivar', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.desactivada.set(true);
    f.detectChanges();
    const host = f.nativeElement.querySelector('evo-checkbox') as HTMLElement;
    expect(input(f).disabled).toBe(true);
    expect(host.hasAttribute('data-evo-disabled')).toBe(true);
    f.componentInstance.desactivada.set(false);
    f.detectChanges();
    expect(input(f).disabled).toBe(false);
    expect(host.hasAttribute('data-evo-disabled')).toBe(false);
  });

  it('só de leitura: o clique não muda nada, continua focável e tem aria-readonly', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.leitura.set(true);
    f.detectChanges();
    const i = input(f);
    expect(i.disabled).toBe(false);
    expect(i.getAttribute('aria-readonly')).toBe('true');
    clicar(i);
    f.detectChanges();
    expect(i.checked).toBe(false);
    expect(f.componentInstance.marcada()).toBe(false);

    f.componentInstance.leitura.set(false);
    f.detectChanges();
    expect(i.hasAttribute('aria-readonly')).toBe(false);
    clicar(i);
    f.detectChanges();
    expect(f.componentInstance.marcada()).toBe(true);
  });

  it('hint: liga-se por aria-describedby', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const ajuda = f.nativeElement.querySelector('.evo-checkbox__message') as HTMLElement;
    expect(ajuda.textContent).toContain('Ajuda');
    expect(input(f).getAttribute('aria-describedby')).toBe(ajuda.id);
  });

  it('o nome acessível por ariaLabel vai para o input', () => {
    const f = TestBed.createComponent(SemRotulo);
    f.detectChanges();
    expect(input(f).getAttribute('aria-label')).toBe('Seleccionar linha');
  });

  describe('formulários', () => {
    it('escreve e lê boolean, e desactiva pelo controlo', () => {
      const f = TestBed.createComponent(AnfitriaoForm);
      f.detectChanges();
      const c = f.componentInstance.controlo;
      c.setValue(true);
      f.detectChanges();
      expect(input(f).checked).toBe(true);
      clicar(input(f));
      expect(c.value).toBe(false);
      c.disable();
      f.detectChanges();
      expect(input(f).disabled).toBe(true);
    });

    it('mostra o erro depois de touched e deduz required', () => {
      const f = TestBed.createComponent(AnfitriaoForm);
      f.componentInstance.controlo.addValidators(Validators.requiredTrue);
      f.componentInstance.controlo.updateValueAndValidity();
      f.detectChanges();
      expect(input(f).required).toBe(true);
      expect(f.nativeElement.querySelector('.evo-checkbox__message--error')).toBeNull();

      f.componentInstance.controlo.markAsTouched();
      f.detectChanges();
      const erro = f.nativeElement.querySelector('.evo-checkbox__message--error') as HTMLElement;
      expect(erro.textContent).toContain('É necessário marcar esta opção.');
      expect(input(f).getAttribute('aria-invalid')).toBe('true');
      expect(input(f).getAttribute('aria-describedby')).toBe(erro.id);

      f.componentInstance.controlo.setValue(true);
      f.detectChanges();
      expect(f.nativeElement.querySelector('.evo-checkbox__message--error')).toBeNull();
      expect(input(f).hasAttribute('aria-invalid')).toBe(false);
    });

    it('as mensagens são sobreponíveis por provideEvoCheckboxMessages()', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [AnfitriaoForm],
        providers: [provideEvoCheckboxMessages({ errors: { required: 'Aceite os termos.' } })],
      });
      const f = TestBed.createComponent(AnfitriaoForm);
      f.componentInstance.controlo.addValidators(Validators.requiredTrue);
      f.componentInstance.controlo.updateValueAndValidity();
      f.componentInstance.controlo.markAsTouched();
      f.detectChanges();
      expect(f.nativeElement.querySelector('.evo-checkbox__message--error').textContent).toContain(
        'Aceite os termos.',
      );
    });
  });

  /**
   * Regra 1. O teste é feito sobre o TEXTO do CSS e não por getComputedStyle,
   * porque o jsdom não resolve var() nem interpreta @layer: uma verificação por
   * estilo computado passaria sempre, sem medir nada.
   */
  it('não declara os próprios tokens fora das variantes', () => {
    const fixture = TestBed.createComponent(EvoCheckbox);
    fixture.detectChanges();

    const css = [...document.querySelectorAll('style')]
      .map((s) => s.textContent ?? '')
      .filter((c) => c.includes('evo-checkbox'))
      .join('\n');

    const base = css.slice(0, css.indexOf('@layer evo.variants'));
    const declaracoes = [...base.matchAll(/(^|[;{\s])(--evo-checkbox-[a-z-]+)\s*:/g)];

    expect(declaracoes.map((m) => m[2])).toEqual([]);
    expect(css).toContain('var(--evo-checkbox-bg,');
    expect(css).not.toContain('@property');
  });
});
