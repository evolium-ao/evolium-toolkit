import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { beforeEach, describe, expect, it } from 'vitest';
import { EvoRadio, EvoRadioGroup, EvoRadioOption } from './evo-radio';
import { evoRadioMeta } from './radio.tokens';
import { provideEvoRadioMessages } from './radio.messages';

interface Plano {
  id: number;
  nome: string;
}

@Component({
  imports: [EvoRadioGroup, EvoRadio],
  template: `
    <evo-radio-group
      [(value)]="plano"
      label="Plano"
      hint="Pode mudar depois."
      [orientation]="orientacao()"
      [size]="tamanho()"
      [disabled]="desactivado()"
      [readonly]="leitura()"
      [card]="cartao()"
    >
      <evo-radio [value]="1">Mensal</evo-radio>
      <evo-radio [value]="12" hint="Poupa 15%">Anual</evo-radio>
      <evo-radio [value]="99" disabled>Vitalício</evo-radio>
    </evo-radio-group>
    <evo-radio-group [(value)]="outro" ariaLabel="Outro grupo">
      <evo-radio value="a">A</evo-radio>
      <evo-radio value="b">B</evo-radio>
    </evo-radio-group>
  `,
})
class Anfitriao {
  readonly plano = signal<number | null>(null);
  readonly outro = signal<string | null>(null);
  readonly orientacao = signal<'vertical' | 'horizontal'>('vertical');
  readonly tamanho = signal('md');
  readonly desactivado = signal(false);
  readonly leitura = signal(false);
  readonly cartao = signal(false);
}

@Component({
  imports: [EvoRadioGroup, ReactiveFormsModule],
  template: `<evo-radio-group [formControl]="controlo" [options]="opcoes" label="Pagamento" />`,
})
class AnfitriaoForm {
  readonly opcoes: EvoRadioOption<number>[] = [
    { value: 10, label: 'Multicaixa' },
    { value: 20, label: 'Transferência', hint: '2 dias úteis' },
    { value: 30, label: 'Numerário', disabled: true },
  ];
  readonly controlo = new FormControl<number | null>(null);
}

@Component({
  imports: [EvoRadioGroup, EvoRadio],
  template: `
    <evo-radio-group [(value)]="escolhido" [compareWith]="mesmoId" ariaLabel="Planos">
      @for (p of planos; track p.id) {
        <evo-radio [value]="p">{{ p.nome }}</evo-radio>
      }
    </evo-radio-group>
  `,
})
class AnfitriaoObjectos {
  readonly planos: Plano[] = [
    { id: 1, nome: 'Base' },
    { id: 2, nome: 'Pro' },
  ];
  readonly escolhido = signal<Plano | null>({ id: 2, nome: 'cópia' });
  readonly mesmoId = (a: Plano, b: Plano) => a.id === b.id;
}

const inputs = (f: { nativeElement: HTMLElement }, grupo = 0) => [
  ...f.nativeElement
    .querySelectorAll('evo-radio-group')
    [grupo].querySelectorAll<HTMLInputElement>('input[type=radio]'),
];

describe('EvoRadio / EvoRadioGroup', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Anfitriao, AnfitriaoForm, AnfitriaoObjectos],
    }).compileComponents();
  });

  it('o grupo tem role=radiogroup nomeado pelo label, e os radios são nativos', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const lista = f.nativeElement.querySelector('[role=radiogroup]') as HTMLElement;
    const titulo = f.nativeElement.querySelector('.evo-radio-group__label') as HTMLElement;
    expect(lista.getAttribute('aria-labelledby')).toBe(titulo.id);
    expect(titulo.textContent).toContain('Plano');
    expect(inputs(f).map((i) => i.type)).toEqual(['radio', 'radio', 'radio']);
    expect(inputs(f).every((i) => !i.hasAttribute('aria-checked'))).toBe(true);
  });

  it('cada grupo tem um name próprio e único, partilhado pelos seus radios', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const nomesA = new Set(inputs(f, 0).map((i) => i.name));
    const nomesB = new Set(inputs(f, 1).map((i) => i.name));
    expect(nomesA.size).toBe(1);
    expect(nomesB.size).toBe(1);
    expect([...nomesA][0]).not.toBe([...nomesB][0]);
  });

  it('escolher actualiza [(value)], o checked e o data-evo-checked — e só um fica escolhido', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const [mensal, anual] = inputs(f);
    mensal.click();
    f.detectChanges();
    expect(f.componentInstance.plano()).toBe(1);
    expect(mensal.checked).toBe(true);

    anual.click();
    f.detectChanges();
    expect(f.componentInstance.plano()).toBe(12);
    expect(mensal.checked).toBe(false);
    const hosts = [
      ...f.nativeElement.querySelectorAll('evo-radio-group')[0].querySelectorAll('evo-radio'),
    ] as HTMLElement[];
    expect(hosts.map((h) => h.hasAttribute('data-evo-checked'))).toEqual([false, true, false]);
  });

  it('o valor é de qualquer tipo: números ficam números', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    inputs(f)[1].click();
    expect(f.componentInstance.plano()).toBe(12);
    expect(typeof f.componentInstance.plano()).toBe('number');
  });

  it('compareWith escolhe a opção certa mesmo com outra referência', () => {
    const f = TestBed.createComponent(AnfitriaoObjectos);
    f.detectChanges();
    expect(inputs(f).map((i) => i.checked)).toEqual([false, true]);
    inputs(f)[0].click();
    f.detectChanges();
    expect(f.componentInstance.escolhido()).toBe(f.componentInstance.planos[0]);
  });

  it('uma opção desactivada fica disabled e não escolhe', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const vitalicio = inputs(f)[2];
    expect(vitalicio.disabled).toBe(true);
    vitalicio.click();
    expect(f.componentInstance.plano()).toBeNull();
  });

  it('desactivar o grupo desactiva todos, e o atributo sai ao reactivar', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.desactivado.set(true);
    f.detectChanges();
    const grupo = f.nativeElement.querySelector('evo-radio-group') as HTMLElement;
    expect(inputs(f).every((i) => i.disabled)).toBe(true);
    expect(grupo.hasAttribute('data-evo-disabled')).toBe(true);
    f.componentInstance.desactivado.set(false);
    f.detectChanges();
    expect(inputs(f)[0].disabled).toBe(false);
    expect(grupo.hasAttribute('data-evo-disabled')).toBe(false);
  });

  it('só de leitura: o clique não muda nada e há aria-readonly', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.plano.set(1);
    f.componentInstance.leitura.set(true);
    f.detectChanges();
    const lista = f.nativeElement.querySelector('[role=radiogroup]') as HTMLElement;
    expect(lista.getAttribute('aria-readonly')).toBe('true');
    inputs(f)[1].click();
    f.detectChanges();
    expect(f.componentInstance.plano()).toBe(1);
    // (O navegador repõe também o radio anterior ao cancelar o clique; o jsdom não —
    // isso confirma-se no playground, não aqui.)
    expect(inputs(f)[1].checked).toBe(false);

    f.componentInstance.leitura.set(false);
    f.detectChanges();
    expect(lista.hasAttribute('aria-readonly')).toBe(false);
  });

  it('reflecte orientação, tamanho e cartão, e sai ao voltar ao estado inicial', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.componentInstance.orientacao.set('horizontal');
    f.componentInstance.tamanho.set('lg');
    f.componentInstance.cartao.set(true);
    f.detectChanges();
    const grupo = f.nativeElement.querySelector('evo-radio-group') as HTMLElement;
    const radio = f.nativeElement.querySelector('evo-radio') as HTMLElement;
    expect(grupo.getAttribute('data-evo-orientation')).toBe('horizontal');
    expect(grupo.getAttribute('data-evo-size')).toBe('lg');
    expect(radio.getAttribute('data-evo-size')).toBe('lg');
    expect(radio.hasAttribute('data-evo-card')).toBe(true);

    f.componentInstance.cartao.set(false);
    f.componentInstance.orientacao.set('vertical');
    f.componentInstance.tamanho.set('md');
    f.detectChanges();
    expect(grupo.getAttribute('data-evo-orientation')).toBe('vertical');
    expect(radio.hasAttribute('data-evo-card')).toBe(false);
  });

  it('a ajuda de uma opção e a do grupo ligam-se por aria-describedby', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    const anual = inputs(f)[1];
    const ajuda = f.nativeElement.querySelector('.evo-radio__hint') as HTMLElement;
    expect(ajuda.textContent).toContain('Poupa 15%');
    expect(anual.getAttribute('aria-describedby')).toBe(ajuda.id);
    expect(inputs(f)[0].hasAttribute('aria-describedby')).toBe(false);

    const lista = f.nativeElement.querySelector('[role=radiogroup]') as HTMLElement;
    const msg = f.nativeElement.querySelector('.evo-radio-group__message') as HTMLElement;
    expect(lista.getAttribute('aria-describedby')).toBe(msg.id);
  });

  describe('formulários', () => {
    it('[options]: desenha as opções e o formulário recebe números, não texto', () => {
      const f = TestBed.createComponent(AnfitriaoForm);
      f.detectChanges();
      expect(inputs(f).length).toBe(3);
      inputs(f)[1].click();
      expect(f.componentInstance.controlo.value).toBe(20);
      expect(inputs(f)[2].disabled).toBe(true);

      f.componentInstance.controlo.setValue(10);
      f.detectChanges();
      expect(inputs(f).map((i) => i.checked)).toEqual([true, false, false]);
    });

    it('desactiva pelo controlo', () => {
      const f = TestBed.createComponent(AnfitriaoForm);
      f.detectChanges();
      f.componentInstance.controlo.disable();
      f.detectChanges();
      expect(inputs(f).every((i) => i.disabled)).toBe(true);
    });

    it('mostra o erro depois de touched e deduz required', () => {
      const f = TestBed.createComponent(AnfitriaoForm);
      f.componentInstance.controlo.addValidators(Validators.required);
      f.componentInstance.controlo.updateValueAndValidity();
      f.detectChanges();
      const lista = f.nativeElement.querySelector('[role=radiogroup]') as HTMLElement;
      expect(lista.getAttribute('aria-required')).toBe('true');
      expect(inputs(f)[0].required).toBe(true);
      expect(f.nativeElement.querySelector('.evo-radio-group__message--error')).toBeNull();

      f.componentInstance.controlo.markAsTouched();
      f.detectChanges();
      const erro = f.nativeElement.querySelector('.evo-radio-group__message--error') as HTMLElement;
      expect(erro.textContent).toContain('Escolha uma opção.');
      expect(lista.getAttribute('aria-invalid')).toBe('true');

      inputs(f)[0].click();
      f.detectChanges();
      expect(f.nativeElement.querySelector('.evo-radio-group__message--error')).toBeNull();
      expect(lista.hasAttribute('aria-invalid')).toBe(false);
    });

    it('as mensagens são sobreponíveis por provideEvoRadioMessages()', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [AnfitriaoForm],
        providers: [provideEvoRadioMessages({ errors: { required: 'Indique a forma.' } })],
      });
      const f = TestBed.createComponent(AnfitriaoForm);
      f.componentInstance.controlo.addValidators(Validators.required);
      f.componentInstance.controlo.updateValueAndValidity();
      f.componentInstance.controlo.markAsTouched();
      f.detectChanges();
      expect(
        f.nativeElement.querySelector('.evo-radio-group__message--error').textContent,
      ).toContain('Indique a forma.');
    });
  });

  /**
   * Regra 1 e paridade `.tokens.ts` ↔ CSS, sobre o TEXTO do CSS: o jsdom não
   * resolve var() nem interpreta @layer.
   */
  it('não declara os próprios tokens fora das variantes e a lista do Studio bate com o CSS', () => {
    const f = TestBed.createComponent(Anfitriao);
    f.detectChanges();

    const css = [...document.querySelectorAll('style')]
      .map((s) => s.textContent ?? '')
      .filter((c) => c.includes('evo-radio'))
      .join('\n');

    const base = css.slice(0, css.indexOf('@layer evo.variants'));
    const declaracoes = [...base.matchAll(/(^|[;{\s])(--evo-radio-[a-z-]+)\s*:/g)];
    expect(declaracoes.map((m) => m[2])).toEqual([]);
    expect(css).not.toContain('@property');

    const noCss = new Set(
      [...css.matchAll(/--evo-radio-[a-z-]+/g)].map((m) => m[0].slice('--evo-'.length)),
    );
    const noStudio = new Set(evoRadioMeta.tokens.map((t) => t.name));
    expect([...noCss].sort()).toEqual([...noStudio].sort());
  });
});
