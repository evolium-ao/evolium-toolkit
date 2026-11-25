import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideEvoDatePickerMessages } from './date-picker.messages';
import { evoDatePickerMeta } from './date-picker.tokens';
import { EvoDatePicker } from './evo-date-picker';

@Component({
  imports: [EvoDatePicker, ReactiveFormsModule],
  template: `
    <form (submit)="enviado = enviado + 1; $event.preventDefault()">
      <evo-date-picker
        id="dp"
        [formControl]="controlo"
        label="Até à data"
        [format]="formato()"
        [min]="minimo()"
        [max]="maximo()"
        [isDateDisabled]="bloqueada()"
        [firstDayOfWeek]="primeiro()"
        [weekNumbers]="semanas()"
        [(open)]="aberto"
      />
    </form>
    <evo-date-picker id="solto" [(value)]="solto" label="Solto" />
  `,
})
class Anfitriao {
  enviado = 0;
  readonly controlo = new FormControl<string | null>(null);
  readonly formato = signal('dd/MM/yyyy');
  readonly minimo = signal<string | null>(null);
  readonly maximo = signal<string | null>(null);
  readonly bloqueada = signal<((iso: string) => boolean) | null>(null);
  readonly primeiro = signal<number | null>(1);
  readonly semanas = signal(false);
  readonly aberto = signal(false);
  readonly solto = signal<string | null>(null);
}

const input = (f: { nativeElement: HTMLElement }, id = 'dp') =>
  (f.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
    `#${id} input.evo-text-field__control`,
  )!;

function escrever(el: HTMLInputElement, texto: string, cursor = texto.length) {
  el.value = texto;
  el.setSelectionRange(cursor, cursor);
  el.dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }));
}

function teclar(el: HTMLInputElement, texto: string) {
  for (const ch of texto) escrever(el, el.value + ch);
}

function tecla(alvo: Element, key: string, extra: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
  alvo.dispatchEvent(e);
  return e;
}

const painel = () => document.querySelector<HTMLElement>('.evo-date-picker__panel');
const dias = () => [...document.querySelectorAll<HTMLButtonElement>('.evo-date-picker__dia')];
const dia = (iso: string) => dias().find((d) => d.dataset['iso'] === iso)!;

describe('EvoDatePicker', () => {
  let f: ReturnType<typeof TestBed.createComponent<Anfitriao>>;
  let a: Anfitriao;
  const ciclo = async () => {
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
  };

  beforeEach(async () => {
    // "Hoje" é 18 de Novembro de 2026 (só o Date é falso).
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 18, 12, 0, 0) });
    await TestBed.configureTestingModule({ imports: [Anfitriao] }).compileComponents();
    f = TestBed.createComponent(Anfitriao);
    a = f.componentInstance;
    f.detectChanges();
  });

  afterEach(() => {
    f.destroy();
    vi.useRealTimers();
  });

  describe('texto com máscara', () => {
    it('compõe o evo-text-field, com máscara, placeholder e maxlength do formato', () => {
      expect(f.nativeElement.querySelector('#dp evo-text-field')).not.toBeNull();
      expect(input(f).placeholder).toBe('dd/mm/aaaa');
      expect(input(f).getAttribute('maxlength')).toBe('10');
      expect(input(f).getAttribute('inputmode')).toBe('numeric');

      a.formato.set('yyyy-MM-dd');
      f.detectChanges();
      expect(input(f).placeholder).toBe('aaaa-mm-dd');
    });

    it('escrever uma data completa emite a string ISO', () => {
      teclar(input(f), '20112026');
      expect(input(f).value).toBe('20/11/2026');
      expect(a.controlo.value).toBe('2026-11-20');
    });

    it('texto a meio dá null e NÃO é apagado enquanto se escreve (o null não re-deriva o texto)', () => {
      teclar(input(f), '2011');
      expect(a.controlo.value).toBeNull();
      expect(input(f).value).toBe('20/11');
      f.detectChanges();
      expect(input(f).value).toBe('20/11');
      teclar(input(f), '2026');
      expect(a.controlo.value).toBe('2026-11-20');
    });

    it('uma data impossível (30/02) dá null e um erro no controlo, não um valor antigo', () => {
      teclar(input(f), '20112026');
      expect(a.controlo.value).toBe('2026-11-20');
      input(f).select();
      escrever(input(f), '');
      teclar(input(f), '30022026');
      expect(a.controlo.value).toBeNull();
      expect(a.controlo.errors).toEqual({ evoDate: true });
    });

    it('num campo obrigatório, o erro da data (impossível) ganha ao "obrigatório"', () => {
      a.controlo.addValidators(Validators.required);
      a.controlo.updateValueAndValidity();
      teclar(input(f), '30022026');
      a.controlo.markAsTouched();
      f.detectChanges();
      expect(Object.keys(a.controlo.errors!)).toContain('required');
      expect(
        (f.nativeElement as HTMLElement).querySelector('#dp [data-evo-tone=error]')!.textContent,
      ).toContain('Data inválida.');
    });

    it('apagar tudo limpa o valor sem erro', () => {
      teclar(input(f), '20112026');
      escrever(input(f), '');
      expect(a.controlo.value).toBeNull();
      expect(a.controlo.errors).toBeNull();
    });

    it('o erro só aparece depois de touched, com a mensagem em português e aria-invalid', () => {
      teclar(input(f), '2011');
      expect(a.controlo.errors).toEqual({ evoDateIncomplete: true });
      f.detectChanges();
      expect(
        f.nativeElement.querySelector('#dp .evo-text-field__message[data-evo-tone=error]'),
      ).toBeNull();

      a.controlo.markAsTouched();
      f.detectChanges();
      const erro = f.nativeElement.querySelector('#dp [data-evo-tone=error]') as HTMLElement;
      expect(erro.textContent).toContain('Data incompleta.');
      expect(input(f).getAttribute('aria-invalid')).toBe('true');
    });

    it('um valor escrito de fora (writeValue/setValue/reset) mostra-se formatado', () => {
      a.controlo.setValue('2026-03-28');
      f.detectChanges();
      expect(input(f).value).toBe('28/03/2026');
      a.controlo.reset();
      f.detectChanges();
      expect(input(f).value).toBe('');
    });

    it('reset limpa também um texto a meio que o valor (null) não mostra', () => {
      teclar(input(f), '2011');
      f.detectChanges(); // o utilizador escreve entre ciclos de detecção
      a.controlo.reset();
      f.detectChanges();
      expect(input(f).value).toBe('');
    });

    it('sem formulário: [(value)] recebe o ISO', () => {
      teclar(input(f, 'solto'), '01022027');
      expect(a.solto()).toBe('2027-02-01');
    });

    it('um formato diferente reescreve a máscara e o valor', () => {
      a.formato.set('yyyy-MM-dd');
      f.detectChanges();
      teclar(input(f), '20261120');
      expect(input(f).value).toBe('2026-11-20');
      expect(a.controlo.value).toBe('2026-11-20');
    });

    it('min/max: fora do intervalo dá null e erro com a data no formato do campo', () => {
      a.minimo.set('2026-11-05');
      a.maximo.set('2026-11-25');
      f.detectChanges();
      teclar(input(f), '01112026');
      expect(a.controlo.value).toBeNull();
      expect(a.controlo.errors).toEqual({ evoDateMin: { min: '05/11/2026' } });
      escrever(input(f), '');
      teclar(input(f), '30112026');
      expect(a.controlo.errors).toEqual({ evoDateMax: { max: '25/11/2026' } });
      escrever(input(f), '');
      teclar(input(f), '10112026');
      expect(a.controlo.errors).toBeNull();
      expect(a.controlo.value).toBe('2026-11-10');
    });

    it('isDateDisabled bloqueia datas escritas', () => {
      a.bloqueada.set((iso) => iso === '2026-11-20');
      f.detectChanges();
      teclar(input(f), '20112026');
      expect(a.controlo.value).toBeNull();
      expect(a.controlo.errors).toEqual({ evoDateDisabled: true });
    });

    it('as mensagens são sobreponíveis por provideEvoDatePickerMessages()', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [Anfitriao],
        providers: [provideEvoDatePickerMessages({ errors: { evoDate: 'Não é uma data.' } })],
      });
      const g = TestBed.createComponent(Anfitriao);
      g.detectChanges();
      const el = (g.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        '#dp input.evo-text-field__control',
      )!;
      for (const ch of '30022026') escrever(el, el.value + ch);
      g.componentInstance.controlo.markAsTouched();
      g.detectChanges();
      expect(
        (g.nativeElement.querySelector('#dp [data-evo-tone=error]') as HTMLElement).textContent,
      ).toContain('Não é uma data.');
      g.destroy();
    });

    it('Enter no campo não submete o formulário', () => {
      const e = tecla(input(f), 'Enter');
      expect(e.defaultPrevented).toBe(true);
    });
  });

  describe('painel', () => {
    it('o botão do calendário abre um dialog com a grelha do mês e o foco no dia', async () => {
      a.controlo.setValue('2026-11-20');
      f.detectChanges();
      const botao = (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
        '#dp .evo-date-picker__abrir',
      )!;
      expect(botao.getAttribute('aria-haspopup')).toBe('dialog');
      expect(botao.getAttribute('aria-expanded')).toBe('false');
      botao.click();
      await ciclo();

      expect(painel()?.getAttribute('role')).toBe('dialog');
      expect(botao.getAttribute('aria-expanded')).toBe('true');
      expect(botao.getAttribute('aria-controls')).toBe(painel()!.id);
      expect(painel()!.querySelector('.evo-date-picker__label')!.textContent).toContain('novembro');
      expect(dias().length).toBe(42);
      // dia seleccionado e hoje
      expect(
        dia('2026-11-20').getAttribute('aria-selected') ??
          dia('2026-11-20').closest('td')!.getAttribute('aria-selected'),
      ).toBe('true');
      expect(dia('2026-11-18').getAttribute('aria-current')).toBe('date');
      expect(dia('2026-11-20').getAttribute('tabindex')).toBe('0');
      expect(dia('2026-11-19').getAttribute('tabindex')).toBe('-1');
      expect(dia('2026-11-20').getAttribute('aria-label')?.toLowerCase()).toContain(
        '20 de novembro de 2026',
      );
    });

    it('clicar no campo abre mas deixa o foco no input; Tab/focar não abre', async () => {
      input(f).dispatchEvent(new FocusEvent('focus'));
      await ciclo();
      expect(painel()).toBeNull();

      const caixa = f.nativeElement.querySelector('#dp .evo-text-field__box') as HTMLElement;
      caixa.click();
      await ciclo();
      expect(painel()).not.toBeNull();
    });

    it('↓ no campo abre e leva o foco ao dia; Escape fecha e devolve o foco ao input', async () => {
      a.controlo.setValue('2026-11-20');
      input(f).focus();
      const e = tecla(input(f), 'ArrowDown');
      expect(e.defaultPrevented).toBe(true);
      await ciclo();
      expect(painel()).not.toBeNull();
      expect(document.activeElement).toBe(dia('2026-11-20'));

      tecla(document.activeElement!, 'Escape');
      await ciclo();
      expect(painel()).toBeNull();
      expect(document.activeElement).toBe(input(f));
    });

    it('escolher um dia fecha, escreve o texto e emite o ISO (também um dia de outro mês)', async () => {
      a.controlo.setValue('2026-11-20');
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      dia('2026-12-01').click();
      await ciclo();
      expect(painel()).toBeNull();
      expect(a.controlo.value).toBe('2026-12-01');
      expect(input(f).value).toBe('01/12/2026');
    });

    it('as setas movem o dia em foco sem mudar o valor; Enter (clique) escolhe', async () => {
      a.controlo.setValue('2026-11-20');
      input(f).focus();
      tecla(input(f), 'ArrowDown');
      await ciclo();
      tecla(document.activeElement!, 'ArrowRight');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-11-21'));
      expect(a.controlo.value).toBe('2026-11-20');
      tecla(document.activeElement!, 'ArrowDown');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-11-28'));
      tecla(document.activeElement!, 'ArrowLeft');
      tecla(document.activeElement!, 'ArrowUp');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-11-20'));
    });

    it('PageDown/PageUp mudam o mês e guardam o dia pretendido (31 → 28 → 31)', async () => {
      a.controlo.setValue('2026-01-31');
      input(f).focus();
      tecla(input(f), 'ArrowDown');
      await ciclo();
      tecla(document.activeElement!, 'PageDown');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-02-28'));
      tecla(document.activeElement!, 'PageDown');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-03-31'));
      tecla(document.activeElement!, 'PageUp', { ctrlKey: true });
      await ciclo();
      expect(document.activeElement).toBe(dia('2025-03-31'));
    });

    it('Home/End vão ao início/fim da semana (segunda a domingo)', async () => {
      a.controlo.setValue('2026-11-18'); // quarta
      input(f).focus();
      tecla(input(f), 'ArrowDown');
      await ciclo();
      tecla(document.activeElement!, 'Home');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-11-16'));
      tecla(document.activeElement!, 'End');
      await ciclo();
      expect(document.activeElement).toBe(dia('2026-11-22'));
    });

    it('firstDayOfWeek muda a ordem dos cabeçalhos', async () => {
      a.primeiro.set(0);
      f.detectChanges();
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      const cab = [...document.querySelectorAll('.evo-date-picker__dia-semana')].map((t) =>
        t.getAttribute('abbr')!.toLowerCase(),
      );
      expect(cab[0]).toContain('domingo');
      expect(cab[6]).toContain('sábado');
    });

    it('weekNumbers acrescenta a coluna da semana ISO', async () => {
      a.semanas.set(true);
      f.detectChanges();
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      const nums = [...document.querySelectorAll('.evo-date-picker__semana[scope=row]')].map((t) =>
        t.textContent!.trim(),
      );
      expect(nums.length).toBe(6);
      expect(nums).toContain('47'); // 16–22 de Nov de 2026: semana ISO 47
    });

    it('dias fora de min/max ou bloqueados têm aria-disabled e não se escolhem', async () => {
      a.minimo.set('2026-11-10');
      a.maximo.set('2026-11-25');
      a.bloqueada.set((iso) => iso === '2026-11-18');
      f.detectChanges();
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      expect(dia('2026-11-09').getAttribute('aria-disabled')).toBe('true');
      expect(dia('2026-11-26').getAttribute('aria-disabled')).toBe('true');
      expect(dia('2026-11-18').getAttribute('aria-disabled')).toBe('true');
      expect(dia('2026-11-17').hasAttribute('aria-disabled')).toBe(false);

      dia('2026-11-09').click();
      await ciclo();
      expect(a.controlo.value).toBeNull();
      expect(painel()).not.toBeNull();
      dia('2026-11-17').click();
      await ciclo();
      expect(a.controlo.value).toBe('2026-11-17');
    });

    it('Hoje escolhe o dia de hoje; Limpar apaga', async () => {
      a.controlo.setValue('2026-03-28');
      const abrir = () =>
        (f.nativeElement as HTMLElement)
          .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
          .click();
      abrir();
      await ciclo();
      const botoes = [
        ...document.querySelectorAll<HTMLButtonElement>('.evo-date-picker__footer button'),
      ];
      botoes[0].click();
      await ciclo();
      expect(a.controlo.value).toBe('2026-11-18');

      abrir();
      await ciclo();
      [
        ...document.querySelectorAll<HTMLButtonElement>('.evo-date-picker__footer button'),
      ][1].click();
      await ciclo();
      expect(a.controlo.value).toBeNull();
      expect(input(f).value).toBe('');
    });

    it('vistas: rótulo → meses → anos, e voltar escolhendo', async () => {
      a.controlo.setValue('2026-11-20');
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      const rotulo = () => document.querySelector<HTMLButtonElement>('.evo-date-picker__label')!;
      rotulo().click();
      await ciclo();
      expect(rotulo().textContent!.trim()).toBe('2026');
      expect(document.querySelectorAll('.evo-date-picker__celula').length).toBe(12);

      rotulo().click();
      await ciclo();
      expect(rotulo().textContent!.trim()).toBe('2010–2029');
      const anos = [...document.querySelectorAll<HTMLButtonElement>('.evo-date-picker__celula')];
      expect(anos.length).toBe(20);
      anos.find((b) => b.textContent!.trim() === '2025')!.click();
      await ciclo();
      expect(rotulo().textContent!.trim()).toBe('2025');
      // escolher o mês volta aos dias, sem mudar o valor
      [...document.querySelectorAll<HTMLButtonElement>('.evo-date-picker__celula')][4].click();
      await ciclo();
      expect(rotulo().textContent!.toLowerCase()).toContain('maio');
      expect(a.controlo.value).toBe('2026-11-20');
      expect(dias().length).toBe(42);
    });

    it('teclas seguidas numa vista de meses: Enter escolhe o mês para onde a seta foi, mesmo antes do foco acompanhar', async () => {
      a.controlo.setValue('2026-03-28');
      f.nativeElement.querySelector('#dp .evo-date-picker__abrir')!.click();
      await ciclo();
      document.querySelector<HTMLButtonElement>('.evo-date-picker__label')!.click();
      await ciclo();
      const celula = () =>
        document.querySelector<HTMLButtonElement>('.evo-date-picker__celula[tabindex="0"]')!;
      // Direita, baixo e Enter sem esperar pelo foco (nem pela vista): 3 → 4 → 7 (julho).
      tecla(celula(), 'ArrowRight');
      tecla(celula(), 'ArrowDown');
      tecla(celula(), 'Enter');
      await ciclo();
      expect(
        document.querySelector('.evo-date-picker__label')!.textContent!.toLowerCase(),
      ).toContain('julho');
      expect(a.controlo.value).toBe('2026-03-28');
    });

    it('os botões < > mudam só o mês visível', async () => {
      a.controlo.setValue('2026-11-20');
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      const [anterior, seguinte] = [
        ...document.querySelectorAll<HTMLButtonElement>('.evo-date-picker__nav'),
      ];
      expect(anterior.getAttribute('aria-label')).toBe('Mês anterior');
      seguinte.click();
      seguinte.click();
      await ciclo();
      expect(
        document.querySelector('.evo-date-picker__label')!.textContent!.toLowerCase(),
      ).toContain('janeiro');
      expect(a.controlo.value).toBe('2026-11-20');
    });

    it('o painel fecha quando o foco sai do campo e do painel, e marca touched', async () => {
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      expect(painel()).not.toBeNull();
      const fora = document.createElement('button');
      document.body.append(fora);
      painel()!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: fora }));
      await ciclo();
      expect(painel()).toBeNull();
      expect(a.controlo.touched).toBe(true);
      fora.remove();
    });

    it('o botão com o foco ser destruído (escolher mês/ano) não fecha o painel', async () => {
      f.nativeElement.querySelector('#dp .evo-date-picker__abrir')!.click();
      await ciclo();
      const espera = () => new Promise((r) => setTimeout(r, 10));
      // O que o Chrome faz ao trocar de vista: `focusout` sem destino, com o botão ainda no DOM,
      // e logo a seguir o botão sai.
      const destruido = document.createElement('button');
      painel()!.append(destruido);
      destruido.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      destruido.remove();
      await espera();
      await ciclo();
      expect(painel()).not.toBeNull();
      expect(a.controlo.touched).toBe(false);

      // Já o foco a sair de verdade (um botão que continua no DOM perde-o, clique fora) fecha.
      expect(painel()!.contains(document.activeElement)).toBe(true);
      (document.activeElement as HTMLElement).blur();
      await espera();
      await ciclo();
      expect(painel()).toBeNull();
      expect(a.controlo.touched).toBe(true);
    });

    it('desactivado: não abre', async () => {
      a.controlo.disable();
      f.detectChanges();
      (f.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
        .click();
      await ciclo();
      expect(painel()).toBeNull();
      expect(input(f).disabled).toBe(true);
    });
  });

  /**
   * Regra 1 e paridade `.tokens.ts` ↔ CSS, sobre o TEXTO do CSS: o jsdom não resolve
   * var() nem interpreta @layer.
   */
  it('não declara os próprios tokens e a lista do Studio bate com o CSS', async () => {
    (f.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('#dp .evo-date-picker__abrir')!
      .click();
    await ciclo();
    const css = [...document.querySelectorAll('style')]
      .map((s) => s.textContent ?? '')
      .filter((c) => c.includes('evo-date-picker'))
      .join('\n');
    expect(
      [...css.matchAll(/(^|[;{\s])(--evo-date-picker-[a-z-]+)\s*:/g)].map((m) => m[2]),
    ).toEqual([]);
    expect(css).not.toContain('@property');
    const noCss = new Set(
      [...css.matchAll(/--evo-date-picker-[a-z-]+/g)].map((m) => m[0].slice('--evo-'.length)),
    );
    const noStudio = new Set(evoDatePickerMeta.tokens.map((t) => t.name));
    expect([...noCss].sort()).toEqual([...noStudio].sort());
  });
});
