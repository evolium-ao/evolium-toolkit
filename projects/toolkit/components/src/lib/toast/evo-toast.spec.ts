import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvoToast } from './evo-toast';
import { EvoToastCloseReason } from './toast.types';
import { evoToastMeta } from './toast.tokens';

/** O CDK e o cartão ouvem pointer events; o jsdom pode não ter `PointerEvent`: um `MouseEvent` chega. */
function ponteiro(alvo: Element, tipo: 'pointerenter' | 'pointerleave', pointerType = 'mouse') {
  const e = new MouseEvent(tipo, { bubbles: false });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  alvo.dispatchEvent(e);
}

describe('EvoToast', () => {
  let f: ComponentFixture<EvoToast>;
  let el: HTMLElement;
  let motivos: EvoToastCloseReason[];
  let fechado: number;
  let accoes: number;

  const definir = (nome: string, valor: unknown) => f.componentRef.setInput(nome, valor);
  const q = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s);

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({ imports: [EvoToast] }).compileComponents();
    f = TestBed.createComponent(EvoToast);
    el = f.nativeElement;
    motivos = [];
    fechado = 0;
    accoes = 0;
    f.componentInstance.closeRequested.subscribe((m) => motivos.push(m));
    f.componentInstance.closed.subscribe(() => fechado++);
    f.componentInstance.actionClicked.subscribe(() => accoes++);
    definir('message', 'Guardado.');
    f.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  /** Deixa os efeitos correrem e avança o relógio falso. */
  async function passar(ms: number) {
    await vi.advanceTimersByTimeAsync(ms);
    f.detectChanges();
  }

  describe('render', () => {
    it('aplica a classe base, role group e um nome vindo da mensagem', () => {
      expect(el.classList.contains('evo-toast')).toBe(true);
      expect(el.getAttribute('role')).toBe('group');
      const msg = q('.evo-toast__message')!;
      expect(msg.textContent?.trim()).toBe('Guardado.');
      expect(el.getAttribute('aria-labelledby')).toBe(msg.id);
    });

    it('mostra a descrição só quando existe', () => {
      expect(q('.evo-toast__description')).toBeNull();
      definir('description', 'Já pode fechar o separador.');
      f.detectChanges();
      expect(q('.evo-toast__description')?.textContent?.trim()).toBe('Já pode fechar o separador.');
      definir('description', null);
      f.detectChanges();
      expect(q('.evo-toast__description')).toBeNull();
    });

    it('reflecte o tom no atributo e sai dele ao voltar ao neutro', () => {
      definir('tone', 'success');
      f.detectChanges();
      expect(el.getAttribute('data-evo-tone')).toBe('success');
      definir('tone', 'neutral');
      f.detectChanges();
      expect(el.getAttribute('data-evo-tone')).toBe('neutral');
      expect(q('.evo-toast__icon svg')).toBeNull();
    });

    it('tem um ícone próprio por tom (e o spinner no loading), escondido dos leitores', () => {
      for (const tom of ['success', 'error', 'warning', 'info']) {
        definir('tone', tom);
        f.detectChanges();
        expect(q('.evo-toast__icon svg'), tom).not.toBeNull();
        expect(q('.evo-toast__icon')!.getAttribute('aria-hidden')).toBe('true');
      }
      definir('tone', 'loading');
      f.detectChanges();
      expect(q('.evo-toast__spinner')).not.toBeNull();
      expect(q('.evo-toast__icon svg')).toBeNull();
    });

    it('icon=false esconde o ícone', () => {
      definir('tone', 'success');
      definir('icon', false);
      f.detectChanges();
      expect(q('.evo-toast__icon')).toBeNull();
    });

    it('diz o tom antes da mensagem, só aos leitores de ecrã, e só nos tons com nome', () => {
      definir('tone', 'error');
      f.detectChanges();
      expect(q('.evo-toast__tone')?.textContent).toBe('Erro: ');
      definir('tone', 'neutral');
      f.detectChanges();
      expect(q('.evo-toast__tone')).toBeNull();
      definir('tone', 'meu-tom');
      f.detectChanges();
      expect(q('.evo-toast__tone')).toBeNull();
    });
  });

  describe('botões', () => {
    it('o × tem nome acessível e pede o fecho', () => {
      const x = q<HTMLButtonElement>('.evo-toast__close')!;
      expect(x.getAttribute('aria-label')).toBe('Fechar');
      x.click();
      expect(motivos).toEqual(['close-button']);
    });

    it('closable=false tira o ×', () => {
      definir('closable', false);
      f.detectChanges();
      expect(q('.evo-toast__close')).toBeNull();
    });

    it('a acção só existe quando definida e emite ao clicar', () => {
      expect(q('.evo-toast__action')).toBeNull();
      definir('action', { label: 'Desfazer' });
      f.detectChanges();
      const b = q<HTMLButtonElement>('.evo-toast__action')!;
      expect(b.textContent?.trim()).toBe('Desfazer');
      b.click();
      expect(accoes).toBe(1);
      // Quem decide fechar é o dono do estado: o cartão não pede o fecho pela acção.
      expect(motivos).toEqual([]);
    });

    it('Escape pede o fecho', () => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(motivos).toEqual(['escape']);
    });

    it('dismissOnClick fecha ao clicar no cartão, mas não nos botões', () => {
      definir('action', { label: 'Desfazer' });
      f.detectChanges();
      el.click();
      expect(motivos).toEqual([]);

      definir('dismissOnClick', true);
      f.detectChanges();
      q<HTMLButtonElement>('.evo-toast__action')!.click();
      expect(motivos).toEqual([]);
      q('.evo-toast__message')!.click();
      expect(motivos).toEqual(['click']);
    });
  });

  describe('tempo', () => {
    it('sem duração não fecha sozinho', async () => {
      await passar(60_000);
      expect(motivos).toEqual([]);
    });

    it('fecha com o motivo timeout quando o tempo acaba', async () => {
      definir('duration', 3000);
      f.detectChanges();
      await passar(2999);
      expect(motivos).toEqual([]);
      await passar(2);
      expect(motivos).toEqual(['timeout']);
    });

    it('pausa com o rato por cima e retoma com o que faltava', async () => {
      definir('duration', 3000);
      f.detectChanges();
      await passar(2000);

      ponteiro(el, 'pointerenter');
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(true);
      await passar(10_000);
      expect(motivos).toEqual([]);

      ponteiro(el, 'pointerleave');
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(false);
      await passar(900);
      expect(motivos).toEqual([]);
      await passar(200);
      expect(motivos).toEqual(['timeout']);
    });

    it('o toque não pausa (não há pointerleave num ecrã táctil)', async () => {
      definir('duration', 1000);
      f.detectChanges();
      ponteiro(el, 'pointerenter', 'touch');
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(false);
      await passar(1100);
      expect(motivos).toEqual(['timeout']);
    });

    it('pausa enquanto o foco está dentro; passar de um botão para outro não retoma', async () => {
      definir('duration', 1000);
      definir('action', { label: 'Desfazer' });
      f.detectChanges();
      const acao = q<HTMLButtonElement>('.evo-toast__action')!;
      const x = q<HTMLButtonElement>('.evo-toast__close')!;
      acao.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(true);

      acao.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: x }));
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(true);
      await passar(5000);
      expect(motivos).toEqual([]);

      x.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(false);
      await passar(1100);
      expect(motivos).toEqual(['timeout']);
    });

    it('pausa com o separador escondido', async () => {
      definir('duration', 1000);
      f.detectChanges();
      await passar(0);
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      f.detectChanges();
      expect(el.hasAttribute('data-evo-paused')).toBe(true);
      await passar(5000);
      expect(motivos).toEqual([]);

      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      await passar(1100);
      expect(motivos).toEqual(['timeout']);
    });

    it('uma versão nova reinicia o tempo', async () => {
      definir('duration', 1000);
      f.detectChanges();
      await passar(800);
      definir('version', 1);
      f.detectChanges();
      await passar(800);
      expect(motivos).toEqual([]);
      await passar(300);
      expect(motivos).toEqual(['timeout']);
    });

    it('não conta o tempo depois de começar a sair', async () => {
      definir('duration', 1000);
      definir('closing', true);
      f.detectChanges();
      await passar(5000);
      expect(motivos).toEqual([]);
    });
  });

  describe('barra de tempo', () => {
    it('só aparece com showProgress e duração, com a animação desse tempo', () => {
      definir('duration', 4000);
      f.detectChanges();
      expect(q('.evo-toast__progress')).toBeNull();
      definir('showProgress', true);
      f.detectChanges();
      const barra = q('.evo-toast__progress')!;
      expect(barra.style.animationDuration).toBe('4000ms');
      expect(barra.getAttribute('aria-hidden')).toBe('true');

      definir('duration', 0);
      f.detectChanges();
      expect(q('.evo-toast__progress')).toBeNull();
    });

    it('uma versão nova cria outra barra (reinicia a animação)', () => {
      definir('duration', 4000);
      definir('showProgress', true);
      f.detectChanges();
      const antes = q('.evo-toast__progress');
      definir('version', 1);
      f.detectChanges();
      expect(q('.evo-toast__progress')).not.toBe(antes);
    });
  });

  describe('saída', () => {
    it('closing marca o atributo e emite closed depois da animação (0 sem CSS)', async () => {
      expect(el.hasAttribute('data-evo-closing')).toBe(false);
      definir('closing', true);
      f.detectChanges();
      expect(el.hasAttribute('data-evo-closing')).toBe(true);
      expect(fechado).toBe(0);
      await passar(1);
      expect(fechado).toBe(1);
    });

    it('espera pela duração da animação de saída', async () => {
      const original = window.getComputedStyle;
      vi.spyOn(window, 'getComputedStyle').mockImplementation((e, p) => {
        const real = original(e, p);
        return new Proxy(real, {
          get: (t, k) => (k === 'animationDuration' ? '0.15s' : Reflect.get(t, k)),
        });
      });
      definir('closing', true);
      f.detectChanges();
      await passar(100);
      expect(fechado).toBe(0);
      await passar(100);
      expect(fechado).toBe(1);
      vi.restoreAllMocks();
    });
  });

  /**
   * Regra 1 e paridade `.tokens.ts` ↔ CSS, sobre o TEXTO do CSS: o jsdom não
   * resolve var() nem interpreta @layer. O `z-index` é lido pelo TypeScript
   * (aplicado inline no contentor), não pelo CSS.
   */
  it('não declara os próprios tokens e a lista do Studio bate com o CSS', () => {
    const css = [...document.querySelectorAll('style')]
      .map((s) => s.textContent ?? '')
      .filter((c) => c.includes('evo-toast'))
      .join('\n');

    const declaracoes = [...css.matchAll(/(^|[;{\s])(--evo-toast-[a-z-]+)\s*:/g)];
    expect(declaracoes.map((m) => m[2])).toEqual([]);
    expect(css).not.toContain('@property');
    expect(css).toContain('var(--evo-toast-bg,');

    const naoCss = ['toast-z-index'];
    const noCss = new Set(
      [...css.matchAll(/--evo-toast-[a-z-]+/g)]
        .map((m) => m[0].slice('--evo-'.length))
        .filter((n) => !naoCss.includes(n)),
    );
    const noStudio = new Set(
      evoToastMeta.tokens.map((t) => t.name).filter((n) => !naoCss.includes(n)),
    );
    expect([...noCss].sort()).toEqual([...noStudio].sort());
    expect(evoToastMeta.tokens).toHaveLength(19);
  });
});
