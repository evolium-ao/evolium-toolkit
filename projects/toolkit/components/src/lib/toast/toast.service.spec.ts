import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Component, PLATFORM_ID, TemplateRef, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvoToastRef } from './toast-ref';
import { EvoToastService, provideEvoToasts } from './toast.service';
import { EvoToastTemplateContext } from './toast.types';
import { provideEvoToastMessages } from './toast.messages';

@Component({
  template: `<ng-template #modelo let-ref
    ><b>Rico</b> <i>{{ ref.id }}</i></ng-template
  >`,
})
class ComModelo {
  readonly modelo = viewChild.required<TemplateRef<EvoToastTemplateContext>>('modelo');
}

const cartoes = () => [...document.querySelectorAll<HTMLElement>('evo-toast')];
const textos = () =>
  cartoes().map((c) => c.querySelector('.evo-toast__message')?.textContent?.trim());
const regiao = (pos: string) =>
  document.querySelector<HTMLElement>(`evo-toast-region[data-evo-position="${pos}"]`);

describe('EvoToastService', () => {
  let toasts: EvoToastService;

  /** Avança o relógio falso e corre a detecção de mudanças (os overlays vivem fora de um fixture). */
  async function ciclo(ms = 0) {
    await vi.advanceTimersByTimeAsync(ms);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(0);
    TestBed.tick();
  }

  function configurar(...providers: unknown[]) {
    TestBed.configureTestingModule({ providers: providers as never[] });
    toasts = TestBed.inject(EvoToastService);
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    toasts.dismissAll();
    vi.useRealTimers();
    TestBed.resetTestingModule();
    document
      .querySelectorAll('.cdk-overlay-container, .cdk-live-announcer-element')
      .forEach((e) => e.remove());
  });

  describe('abrir', () => {
    beforeEach(() => configurar());

    it('desenha o cartão num contentor por posição, no overlay do CDK', async () => {
      toasts.show('Olá');
      await ciclo();
      expect(textos()).toEqual(['Olá']);
      const r = regiao('bottom-end')!;
      expect(r.closest('.cdk-overlay-container')).not.toBeNull();
      expect(r.closest('.evo-toast-pane')).not.toBeNull();
    });

    it('cada posição tem o seu contentor', async () => {
      toasts.show({ message: 'a', position: 'top-start' });
      toasts.show({ message: 'b', position: 'top-center' });
      toasts.show({ message: 'c', position: 'bottom-center' });
      await ciclo();
      for (const p of ['top-start', 'top-center', 'bottom-center']) {
        expect(regiao(p), p).not.toBeNull();
      }
      expect(regiao('bottom-end')).toBeNull();
    });

    it('os atalhos põem o tom', async () => {
      // 5 toasts na mesma posição: com o limite por omissão (3) só se veriam 3.
      TestBed.resetTestingModule();
      configurar(provideEvoToasts({ limit: 5 }));
      toasts.success('s');
      toasts.error('e');
      toasts.warning('w');
      toasts.info('i');
      toasts.loading('l');
      await ciclo();
      expect(cartoes().map((c) => c.getAttribute('data-evo-tone'))).toEqual([
        'success',
        'error',
        'warning',
        'info',
        'loading',
      ]);
    });

    it('o contentor fica acima dos modais, em linha', async () => {
      toasts.show('x');
      await ciclo();
      const host = regiao('bottom-end')!.closest<HTMLElement>('.cdk-global-overlay-wrapper')!;
      expect(host.style.zIndex).toBe('var(--evo-toast-z-index, 1600)');
    });

    it('openToasts lista os abertos e esvazia-se ao fechar', async () => {
      const a = toasts.show({ message: 'a', duration: 0 });
      const b = toasts.show({ message: 'b', duration: 0 });
      expect(toasts.openToasts()).toEqual([a, b]);
      a.dismiss();
      await ciclo(10);
      expect(toasts.openToasts()).toEqual([b]);
    });
  });

  describe('tempo', () => {
    beforeEach(() => configurar());

    it('fecha sozinho aos 5000 ms com o motivo timeout', async () => {
      const ref = toasts.show('x');
      await ciclo(4900);
      expect(cartoes()).toHaveLength(1);
      await ciclo(200);
      await expect(ref.closed).resolves.toBe('timeout');
      expect(cartoes()).toHaveLength(0);
    });

    it('o erro e o loading não fecham sozinhos', async () => {
      toasts.error('e');
      toasts.loading('l');
      await ciclo(60_000);
      expect(cartoes()).toHaveLength(2);
    });

    it('com acção dura pelo menos 8000 ms', async () => {
      toasts.info('i', { action: { label: 'Desfazer' } });
      await ciclo(7900);
      expect(cartoes()).toHaveLength(1);
      await ciclo(300);
      expect(cartoes()).toHaveLength(0);
    });

    it('duration explícita ganha; 0 não fecha', async () => {
      toasts.success('a', { duration: 1000 });
      toasts.success('b', { duration: 0 });
      await ciclo(1200);
      expect(textos()).toEqual(['b']);
    });
  });

  describe('fechar', () => {
    beforeEach(() => configurar());

    it('ref.dismiss() fecha com o motivo dismiss', async () => {
      const ref = toasts.show({ message: 'x', duration: 0 });
      await ciclo();
      expect(ref.isOpen).toBe(true);
      ref.dismiss();
      await ciclo(10);
      await expect(ref.closed).resolves.toBe('dismiss');
      expect(ref.isOpen).toBe(false);
      expect(cartoes()).toHaveLength(0);
    });

    it('o × fecha com close-button e deixa o overlay sem contentor vazio', async () => {
      const ref = toasts.show({ message: 'x', duration: 0 });
      await ciclo();
      document.querySelector<HTMLButtonElement>('.evo-toast__close')!.click();
      await ciclo(10);
      await expect(ref.closed).resolves.toBe('close-button');
      expect(regiao('bottom-end')).toBeNull();
      expect(document.querySelector('.evo-toast-pane')).toBeNull();
    });

    it('Escape no cartão fecha só esse toast', async () => {
      const a = toasts.show({ message: 'a', duration: 0 });
      toasts.show({ message: 'b', duration: 0 });
      await ciclo();
      cartoes()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await ciclo(10);
      await expect(a.closed).resolves.toBe('escape');
      expect(textos()).toEqual(['b']);
    });

    it('dismiss(id) fecha um; dismiss() e dismissAll() fecham todos', async () => {
      toasts.show({ id: 'um', message: 'um', duration: 0 });
      toasts.show({ id: 'dois', message: 'dois', duration: 0 });
      await ciclo();
      toasts.dismiss('um');
      await ciclo(10);
      expect(textos()).toEqual(['dois']);
      toasts.show({ message: 'tres', duration: 0 });
      await ciclo();
      toasts.dismissAll();
      await ciclo(10);
      expect(cartoes()).toHaveLength(0);
      toasts.show({ message: 'quatro', duration: 0 });
      await ciclo();
      toasts.dismiss();
      await ciclo(10);
      expect(cartoes()).toHaveLength(0);
    });

    it('dismiss() de um id que não existe não faz nada', () => {
      expect(() => toasts.dismiss('nao-existe')).not.toThrow();
    });
  });

  describe('acção', () => {
    beforeEach(() => configurar());

    it('corre o handler (com a ref) e fecha com o motivo action', async () => {
      const handler = vi.fn();
      const ref = toasts.info('Apagado', { action: { label: 'Desfazer', handler } });
      await ciclo();
      document.querySelector<HTMLButtonElement>('.evo-toast__action')!.click();
      await ciclo(10);
      expect(handler).toHaveBeenCalledWith(ref);
      await expect(ref.closed).resolves.toBe('action');
    });

    it('keepOpen não fecha', async () => {
      const handler = vi.fn();
      toasts.info('x', { action: { label: 'Ver', handler, keepOpen: true } });
      await ciclo();
      document.querySelector<HTMLButtonElement>('.evo-toast__action')!.click();
      await ciclo(10);
      expect(handler).toHaveBeenCalledOnce();
      expect(cartoes()).toHaveLength(1);
    });
  });

  describe('actualizar por id', () => {
    beforeEach(() => configurar());

    it('um id repetido actualiza o toast em vez de empilhar outro e devolve a mesma ref', async () => {
      const a = toasts.show({ id: 'gravar', message: 'A guardar…', tone: 'loading', duration: 0 });
      await ciclo();
      const b = toasts.show({ id: 'gravar', message: 'Guardado.', tone: 'success' });
      await ciclo();
      expect(b).toBe(a);
      expect(textos()).toEqual(['Guardado.']);
      expect(cartoes()[0].getAttribute('data-evo-tone')).toBe('success');
    });

    it('ref.update() junta ao que existe; undefined repõe a omissão e o tempo recomeça', async () => {
      const ref = toasts.show({ message: 'a', duration: 0 });
      await ciclo();
      ref.update({ message: 'b', tone: 'info', duration: undefined });
      await ciclo(4900);
      expect(textos()).toEqual(['b']);
      await ciclo(300);
      expect(cartoes()).toHaveLength(0);
    });

    it('o update reinicia o tempo', async () => {
      const ref = toasts.show({ message: 'a', duration: 1000 });
      await ciclo(800);
      ref.update({ message: 'b' });
      await ciclo(800);
      expect(cartoes()).toHaveLength(1);
      await ciclo(300);
      expect(cartoes()).toHaveLength(0);
    });

    it('a posição não muda por update', async () => {
      const ref = toasts.show({ message: 'a', duration: 0, position: 'top-end' });
      await ciclo();
      ref.update({ position: 'bottom-start' });
      await ciclo();
      expect(regiao('top-end')).not.toBeNull();
      expect(regiao('bottom-start')).toBeNull();
    });

    it('depois de fechado, update() e dismiss() não fazem nada', async () => {
      const ref = toasts.show({ message: 'a', duration: 0 });
      await ciclo();
      ref.dismiss();
      await ciclo(10);
      expect(() => {
        ref.update({ message: 'x' });
        ref.dismiss();
      }).not.toThrow();
      expect(cartoes()).toHaveLength(0);
    });
  });

  describe('promise()', () => {
    beforeEach(() => configurar());

    it('mostra loading e troca por sucesso, com o valor', async () => {
      let resolve!: (v: number) => void;
      const p = new Promise<number>((r) => (resolve = r));
      const devolvida = toasts.promise(p, {
        loading: 'A enviar…',
        success: (n) => `Enviados ${n}`,
        error: 'Falhou',
      });
      await ciclo();
      expect(textos()).toEqual(['A enviar…']);
      expect(cartoes()[0].getAttribute('data-evo-tone')).toBe('loading');
      expect(cartoes()[0].querySelector('.evo-toast__close')).toBeNull();

      resolve(3);
      await expect(devolvida).resolves.toBe(3);
      await ciclo();
      expect(textos()).toEqual(['Enviados 3']);
      expect(cartoes()[0].getAttribute('data-evo-tone')).toBe('success');
      expect(cartoes()[0].querySelector('.evo-toast__close')).not.toBeNull();
      // Já fecha sozinho outra vez.
      await ciclo(5100);
      expect(cartoes()).toHaveLength(0);
    });

    it('troca por erro, que fica, e a rejeição chega ao chamador', async () => {
      const p = Promise.reject(new Error('rede'));
      const devolvida = toasts.promise(p, {
        loading: 'A enviar…',
        success: 'ok',
        error: (e) => `Falhou: ${(e as Error).message}`,
      });
      await expect(devolvida).rejects.toThrow('rede');
      await ciclo(60_000);
      expect(textos()).toEqual(['Falhou: rede']);
      expect(cartoes()[0].getAttribute('data-evo-tone')).toBe('error');
    });
  });

  describe('limite e fila', () => {
    beforeEach(() => configurar());

    it('mostra 3 por posição e o resto espera; ao sair um, entra o seguinte', async () => {
      const refs = ['a', 'b', 'c', 'd', 'e'].map((m) => toasts.show({ message: m, duration: 0 }));
      await ciclo();
      expect(textos()).toEqual(['a', 'b', 'c']);
      refs[0].dismiss();
      await ciclo(10);
      expect(textos()).toEqual(['b', 'c', 'd']);
    });

    it('fechar um toast em fila tira-o sem passar pelo ecrã', async () => {
      toasts.show({ message: 'a', duration: 0 });
      toasts.show({ message: 'b', duration: 0 });
      toasts.show({ message: 'c', duration: 0 });
      const d = toasts.show({ message: 'd', duration: 0 });
      await ciclo();
      d.dismiss();
      await expect(d.closed).resolves.toBe('dismiss');
      await ciclo();
      expect(textos()).toEqual(['a', 'b', 'c']);
      expect(toasts.openToasts()).toHaveLength(3);
    });

    it('o limite é por posição', async () => {
      for (const m of ['a', 'b', 'c']) toasts.show({ message: m, duration: 0 });
      toasts.show({ message: 'x', duration: 0, position: 'top-end' });
      await ciclo();
      expect(textos().sort()).toEqual(['a', 'b', 'c', 'x']);
    });

    it('o tempo de um toast em fila só começa quando ele aparece', async () => {
      for (const m of ['a', 'b', 'c']) toasts.show({ message: m, duration: 0 });
      toasts.show({ message: 'd', duration: 1000 });
      await ciclo(5000);
      expect(textos()).toEqual(['a', 'b', 'c']);
    });
  });

  describe('anúncio para leitores de ecrã', () => {
    let anunciar: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      configurar();
      anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue();
    });

    it('é polite, com o tom antes da mensagem e da descrição', () => {
      toasts.success('Guardado.', { description: 'Pode continuar.' });
      expect(anunciar).toHaveBeenCalledWith('Sucesso: Guardado. Pode continuar.', 'polite');
    });

    it('o erro é assertive', () => {
      toasts.error('Falhou.');
      expect(anunciar).toHaveBeenCalledWith('Erro: Falhou.', 'assertive');
    });

    it('o tom neutro lê só o texto', () => {
      toasts.show('Só texto');
      expect(anunciar).toHaveBeenCalledWith('Só texto', 'polite');
    });

    it('announce substitui o texto', () => {
      toasts.info('Visível', { announce: 'Lido' });
      expect(anunciar).toHaveBeenCalledWith('Lido', 'polite');
    });

    it('um update anuncia outra vez; abrir com o mesmo id também', () => {
      const ref = toasts.show({ id: 'k', message: 'um' });
      ref.update({ message: 'dois' });
      toasts.show({ id: 'k', message: 'tres' });
      expect(anunciar).toHaveBeenCalledTimes(2);
      expect(anunciar).toHaveBeenLastCalledWith('tres', 'polite');
    });

    it('promise() anuncia o resultado', async () => {
      const p = Promise.resolve(1);
      toasts.promise(p, { loading: 'A enviar…', success: 'Enviado.', error: 'Falhou' });
      await p;
      await vi.advanceTimersByTimeAsync(0);
      expect(anunciar).toHaveBeenCalledWith('A carregar: A enviar…', 'polite');
      expect(anunciar).toHaveBeenCalledWith('Sucesso: Enviado.', 'polite');
    });

    it('um <ng-template> sem announce não anuncia nada', () => {
      const comp = TestBed.createComponent(ComModelo);
      comp.detectChanges();
      toasts.show({ message: comp.componentInstance.modelo() });
      expect(anunciar).not.toHaveBeenCalled();
    });

    it('os textos vêm de provideEvoToastMessages()', () => {
      TestBed.resetTestingModule();
      configurar(provideEvoToastMessages({ error: 'Falha' }));
      anunciar = vi.spyOn(TestBed.inject(LiveAnnouncer), 'announce').mockResolvedValue();
      toasts.error('x');
      expect(anunciar).toHaveBeenCalledWith('Falha: x', 'assertive');
    });

    it('o LiveAnnouncer real escreve o texto numa região viva', async () => {
      anunciar.mockRestore();
      toasts.error('Falhou mesmo.');
      await vi.advanceTimersByTimeAsync(200);
      const viva = document.querySelector('.cdk-live-announcer-element[aria-live="assertive"]');
      expect(viva?.textContent).toBe('Erro: Falhou mesmo.');
    });
  });

  describe('conteúdo rico', () => {
    beforeEach(() => configurar());

    it('um <ng-template> serve de mensagem e recebe a ref', async () => {
      const comp = TestBed.createComponent(ComModelo);
      comp.detectChanges();
      const ref = toasts.show({
        message: comp.componentInstance.modelo(),
        duration: 0,
        announce: 'Rico',
      });
      await ciclo();
      const msg = document.querySelector('.evo-toast__message')!;
      expect(msg.querySelector('b')?.textContent).toBe('Rico');
      expect(msg.querySelector('i')?.textContent).toBe(ref.id);
    });
  });

  describe('opções globais', () => {
    it('provideEvoToasts muda posição, duração e limite', async () => {
      configurar(provideEvoToasts({ position: 'top-center', duration: 1000, limit: 1 }));
      toasts.show('a');
      toasts.show('b');
      await ciclo();
      expect(regiao('top-center')).not.toBeNull();
      expect(textos()).toEqual(['a']);
      await ciclo(1100);
      expect(textos()).toEqual(['b']);
    });

    it('duration: 0 global desliga o fecho automático', async () => {
      configurar(provideEvoToasts({ duration: 0 }));
      toasts.show('a');
      await ciclo(60_000);
      expect(cartoes()).toHaveLength(1);
    });

    it('os tokens do provider vão para o contentor do overlay', async () => {
      configurar(provideEvoToasts({ tokens: { 'toast-bg': 'red', '--evo-toast-radius': '2px' } }));
      toasts.show('a');
      await ciclo();
      const host = regiao('bottom-end')!.closest<HTMLElement>('.cdk-global-overlay-wrapper')!;
      expect(host.style.getPropertyValue('--evo-toast-bg')).toBe('red');
      expect(host.style.getPropertyValue('--evo-toast-radius')).toBe('2px');
    });
  });

  /**
   * O jsdom não tem top layer: simulamos popovers abertos para provar a lógica. A verificação
   * real (o modal por cima dos toasts, medida pelo `elementsFromPoint`) fez-se no Chrome.
   */
  describe('por cima dos modais (top layer)', () => {
    const hide = vi.fn();
    const show = vi.fn();
    let matchesOriginal: typeof Element.prototype.matches;

    beforeEach(() => {
      hide.mockClear();
      show.mockClear();
      Object.assign(HTMLElement.prototype, { hidePopover: hide, showPopover: show });
      matchesOriginal = Element.prototype.matches;
      Element.prototype.matches = function (this: Element, seletor: string) {
        return seletor === ':popover-open' ? true : matchesOriginal.call(this, seletor);
      };
      configurar();
    });

    afterEach(() => {
      Element.prototype.matches = matchesOriginal;
      delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
      delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
    });

    /** Um overlay com fundo, como o de um modal, a entrar no contentor do CDK. */
    function abrirFalsoModal(): HTMLElement {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = '<div class="cdk-overlay-backdrop"></div>';
      document.querySelector('.cdk-overlay-container')!.appendChild(wrapper);
      return wrapper;
    }

    it('re-promove o contentor quando entra um overlay com fundo depois dele', async () => {
      toasts.show({ message: 'a', duration: 0 });
      await ciclo();
      const host = regiao('bottom-end')!.closest<HTMLElement>('.cdk-global-overlay-wrapper')!;
      hide.mockClear();
      show.mockClear();

      abrirFalsoModal();
      await ciclo(10);

      expect(hide).toHaveBeenCalledOnce();
      expect(show).toHaveBeenCalledOnce();
      expect(host.parentElement!.lastElementChild).toBe(host);
    });

    it('não re-promove se o que entrou não tem fundo (menu, tooltip…) nem se já está por cima', async () => {
      toasts.show({ message: 'a', duration: 0 });
      await ciclo();
      hide.mockClear();

      const semFundo = document.createElement('div');
      document.querySelector('.cdk-overlay-container')!.appendChild(semFundo);
      await ciclo(10);
      expect(hide).not.toHaveBeenCalled();

      abrirFalsoModal();
      await ciclo(10);
      expect(hide).toHaveBeenCalledOnce();
      // Já está por cima outra vez: a mutação que a própria promoção causou não a repete.
      await ciclo(10);
      expect(hide).toHaveBeenCalledOnce();
    });

    it('um toast novo com um modal por cima re-promove, e a barra de tempo recomeça', async () => {
      toasts.show({ message: 'a', duration: 8000, showProgress: true });
      await ciclo();
      const antes = document.querySelector('.evo-toast__progress');
      abrirFalsoModal();
      await ciclo(10);
      expect(document.querySelector('.evo-toast__progress')).not.toBe(antes);

      hide.mockClear();
      const modal = abrirFalsoModal();
      await ciclo(10);
      hide.mockClear();
      modal.remove();
      abrirFalsoModal();
      toasts.show({ message: 'b', duration: 0 });
      await ciclo(10);
      expect(hide).toHaveBeenCalled();
    });

    it('sem popovers (jsdom, navegadores antigos) não faz nada', async () => {
      Element.prototype.matches = matchesOriginal;
      toasts.show({ message: 'a', duration: 0 });
      await ciclo();
      abrirFalsoModal();
      await ciclo(10);
      expect(hide).not.toHaveBeenCalled();
    });
  });

  describe('servidor', () => {
    it('não desenha nada e devolve uma ref já fechada', async () => {
      configurar({ provide: PLATFORM_ID, useValue: 'server' });
      const ref = toasts.error('x');
      expect(ref).toBeInstanceOf(EvoToastRef);
      expect(ref.isOpen).toBe(false);
      await expect(ref.closed).resolves.toBe('dismiss');
      await ciclo();
      expect(cartoes()).toHaveLength(0);
      expect(toasts.openToasts()).toEqual([]);
    });
  });
});
