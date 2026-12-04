import { Overlay } from '@angular/cdk/overlay';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvoTooltip, EvoTooltipContent, EvoTooltipPlacement } from './evo-tooltip';
import { evoTooltipMeta } from './tooltip.tokens';

@Component({
  imports: [EvoTooltip],
  template: `
    <button
      id="gatilho"
      [evoTooltip]="conteudo()"
      [evoTooltipPlacement]="posicao()"
      [evoTooltipArrow]="seta()"
      [evoTooltipDisabled]="desactivado()"
      [evoTooltipLabel]="comoRotulo()"
      [evoTooltipEnterDelay]="atraso()"
      [evoTooltipEnterNextDelay]="atrasoSeguinte()"
      [(evoTooltipOpen)]="aberto"
    >
      Guardar
    </button>
  `,
})
class Anfitriao {
  readonly conteudo = signal<EvoTooltipContent>('Guarda as alterações');
  readonly posicao = signal<EvoTooltipPlacement>('bottom');
  readonly seta = signal(false);
  readonly desactivado = signal(false);
  readonly comoRotulo = signal(false);
  readonly atraso = signal(100);
  readonly atrasoSeguinte = signal(0);
  readonly aberto = signal(false);
}

@Component({
  imports: [EvoTooltip],
  template: `<span id="t" [evoTooltip]="tpl">?</span
    ><ng-template #tpl><b>NIF</b> sem espaços</ng-template>`,
})
class ComTemplate {}

/** O CDK ouve pointer events; o jsdom pode não ter `PointerEvent`: um `MouseEvent` chega. */
function ponteiro(alvo: Element, tipo: 'pointerenter' | 'pointerleave', pointerType = 'mouse') {
  const e = new MouseEvent(tipo, { bubbles: false });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  alvo.dispatchEvent(e);
}

function tecla(alvo: Element, keyCode: number, key: string) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  Object.defineProperty(e, 'keyCode', { get: () => keyCode });
  alvo.dispatchEvent(e);
}

const painel = () => document.querySelector<HTMLElement>('evo-tooltip-panel');

describe('EvoTooltip', () => {
  let f: ReturnType<typeof TestBed.createComponent<Anfitriao>>;
  let gatilho: HTMLButtonElement;

  let relogio = 0;

  beforeEach(async () => {
    vi.useFakeTimers();
    // Cada teste começa bem depois da janela do `enterNextDelay` do anterior (o relógio é
    // falso, mas o "último tooltip a fechar" é uma variável do módulo).
    vi.setSystemTime(new Date(1_000_000 + (relogio += 100_000)));
    await TestBed.configureTestingModule({ imports: [Anfitriao] }).compileComponents();
    f = TestBed.createComponent(Anfitriao);
    f.detectChanges();
    gatilho = f.nativeElement.querySelector('#gatilho');
  });

  afterEach(() => {
    f.destroy();
    vi.useRealTimers();
  });

  it('não desenha nada até o rato entrar, e abre só depois do atraso', () => {
    expect(painel()).toBeNull();
    ponteiro(gatilho, 'pointerenter');
    vi.advanceTimersByTime(99);
    expect(painel()).toBeNull();
    vi.advanceTimersByTime(1);
    f.detectChanges();
    expect(painel()?.getAttribute('role')).toBe('tooltip');
    expect(painel()?.textContent).toContain('Guarda as alterações');
    expect(f.componentInstance.aberto()).toBe(true);
  });

  it('descreve em vez de rotular: aria-describedby e sem aria-label', () => {
    expect(gatilho.hasAttribute('aria-label')).toBe(false);
    const idDescricao = gatilho.getAttribute('aria-describedby');
    expect(idDescricao).toBeTruthy();
    expect(document.getElementById(idDescricao!)?.textContent).toBe('Guarda as alterações');
  });

  it('evoTooltipLabel usa o texto como aria-label, e deixa de o fazer ao desligar', () => {
    f.componentInstance.comoRotulo.set(true);
    f.detectChanges();
    expect(gatilho.getAttribute('aria-label')).toBe('Guarda as alterações');
    expect(gatilho.hasAttribute('aria-describedby')).toBe(false);

    f.componentInstance.comoRotulo.set(false);
    f.detectChanges();
    expect(gatilho.hasAttribute('aria-label')).toBe(false);
    expect(gatilho.hasAttribute('aria-describedby')).toBe(true);
  });

  it('o rato a sair fecha, com a tolerância para chegar ao painel', () => {
    ponteiro(gatilho, 'pointerenter');
    vi.advanceTimersByTime(100);
    f.detectChanges();
    expect(painel()).not.toBeNull();

    ponteiro(gatilho, 'pointerleave');
    vi.advanceTimersByTime(50);
    // Chegou ao painel (ou à folga à volta dele): fica aberto.
    const pane = document.querySelector('.evo-tooltip-pane')!;
    ponteiro(pane, 'pointerenter');
    vi.advanceTimersByTime(500);
    expect(painel()).not.toBeNull();

    ponteiro(pane, 'pointerleave');
    vi.advanceTimersByTime(100);
    f.detectChanges();
    expect(painel()).toBeNull();
    expect(f.componentInstance.aberto()).toBe(false);
  });

  it('o toque não abre (o toque longo ficou de fora)', () => {
    ponteiro(gatilho, 'pointerenter', 'touch');
    vi.advanceTimersByTime(500);
    expect(painel()).toBeNull();
  });

  it('Escape fecha só o tooltip, não o overlay que está por baixo', () => {
    const abaixo = TestBed.inject(Overlay).create();
    const naoDeviaReceber = vi.fn();
    abaixo.keydownEvents().subscribe(naoDeviaReceber);

    ponteiro(gatilho, 'pointerenter');
    vi.advanceTimersByTime(100);
    f.detectChanges();
    expect(painel()).not.toBeNull();

    tecla(document.body, 27, 'Escape');
    f.detectChanges();
    expect(painel()).toBeNull();
    expect(naoDeviaReceber).not.toHaveBeenCalled();
    abaixo.dispose();
  });

  it('o foco por teclado abre; o foco por rato não', () => {
    // Foco por rato.
    // `buttons`/`detail` a zero é o que o CDK toma por um falso `mousedown` de leitor de ecrã.
    gatilho.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1, detail: 1 }));
    gatilho.focus();
    vi.advanceTimersByTime(300);
    expect(painel()).toBeNull();
    gatilho.blur();

    // Foco por teclado.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    gatilho.focus();
    vi.advanceTimersByTime(100);
    f.detectChanges();
    expect(painel()).not.toBeNull();

    gatilho.blur();
    f.detectChanges();
    expect(painel()).toBeNull();
  });

  it('conteúdo rico por <ng-template>: aria-describedby aponta ao painel só enquanto aberto', () => {
    const g = TestBed.createComponent(ComTemplate);
    g.detectChanges();
    const el = g.nativeElement.querySelector('#t') as HTMLElement;
    expect(el.hasAttribute('aria-describedby')).toBe(false);

    ponteiro(el, 'pointerenter');
    vi.advanceTimersByTime(100);
    g.detectChanges();
    expect(painel()?.querySelector('b')?.textContent).toBe('NIF');
    expect(el.getAttribute('aria-describedby')).toBe(painel()!.id);

    ponteiro(el, 'pointerleave');
    vi.advanceTimersByTime(100);
    g.detectChanges();
    expect(el.hasAttribute('aria-describedby')).toBe(false);
    g.destroy();
  });

  it('desactivado ou sem texto não abre', () => {
    f.componentInstance.desactivado.set(true);
    f.detectChanges();
    ponteiro(gatilho, 'pointerenter');
    vi.advanceTimersByTime(500);
    expect(painel()).toBeNull();

    f.componentInstance.desactivado.set(false);
    f.componentInstance.conteudo.set('   ');
    f.detectChanges();
    ponteiro(gatilho, 'pointerenter');
    vi.advanceTimersByTime(500);
    expect(painel()).toBeNull();
    expect(gatilho.hasAttribute('aria-describedby')).toBe(false);
  });

  it('[(evoTooltipOpen)] abre e fecha por código', () => {
    f.componentInstance.aberto.set(true);
    f.detectChanges();
    expect(painel()).not.toBeNull();
    f.componentInstance.aberto.set(false);
    f.detectChanges();
    expect(painel()).toBeNull();
  });

  it('enterNextDelay vale logo a seguir a outro tooltip fechar', () => {
    f.componentInstance.atraso.set(400);
    f.componentInstance.atrasoSeguinte.set(0);
    f.detectChanges();

    ponteiro(gatilho, 'pointerenter');
    vi.advanceTimersByTime(399);
    expect(painel()).toBeNull();
    vi.advanceTimersByTime(1);
    f.detectChanges();
    expect(painel()).not.toBeNull();

    ponteiro(gatilho, 'pointerleave');
    vi.advanceTimersByTime(100);
    f.detectChanges();
    expect(painel()).toBeNull();

    // Logo a seguir: sem atraso.
    ponteiro(gatilho, 'pointerenter');
    f.detectChanges();
    expect(painel()).not.toBeNull();
  });

  it('o painel recebe o placement, a seta e o tamanho', () => {
    f.componentInstance.posicao.set('top-start');
    f.componentInstance.seta.set(true);
    f.detectChanges();
    f.componentInstance.aberto.set(true);
    f.detectChanges();
    expect(painel()?.getAttribute('data-evo-placement')).toBe('top-start');
    expect(painel()?.hasAttribute('data-evo-arrow')).toBe(true);
    expect(painel()?.querySelector('.evo-tooltip__arrow')).not.toBeNull();

    f.componentInstance.seta.set(false);
    f.detectChanges();
    expect(painel()?.hasAttribute('data-evo-arrow')).toBe(false);
    expect(painel()?.querySelector('.evo-tooltip__arrow')).toBeNull();
  });

  it('copia o z-index (token) para o .cdk-overlay-pane', () => {
    f.componentInstance.aberto.set(true);
    f.detectChanges();
    const pane = document.querySelector<HTMLElement>('.evo-tooltip-pane')!;
    expect(pane.style.zIndex).toContain('--evo-tooltip-z-index');
  });

  /**
   * Regra 1 e paridade `.tokens.ts` ↔ CSS, sobre o TEXTO do CSS: o jsdom não
   * resolve var() nem interpreta @layer. O `z-index` é lido pelo TypeScript
   * (aplicado inline no painel), não pelo CSS.
   */
  it('não declara os próprios tokens e a lista do Studio bate com o CSS', () => {
    f.componentInstance.aberto.set(true);
    f.detectChanges();

    const css = [...document.querySelectorAll('style')]
      .map((s) => s.textContent ?? '')
      .filter((c) => c.includes('evo-tooltip'))
      .join('\n');

    const declaracoes = [...css.matchAll(/(^|[;{\s])(--evo-tooltip-[a-z-]+)\s*:/g)];
    expect(declaracoes.map((m) => m[2])).toEqual([]);
    expect(css).not.toContain('@property');

    const noCss = new Set(
      [...css.matchAll(/--evo-tooltip-[a-z-]+/g)].map((m) => m[0].slice('--evo-'.length)),
    );
    const noStudio = new Set(
      evoTooltipMeta.tokens.map((t) => t.name).filter((n) => n !== 'tooltip-z-index'),
    );
    expect([...noCss].sort()).toEqual([...noStudio].sort());
  });
});
