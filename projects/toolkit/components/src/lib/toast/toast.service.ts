import { LiveAnnouncer } from '@angular/cdk/a11y';
import { Overlay, OverlayContainer, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  EnvironmentProviders,
  Injectable,
  PLATFORM_ID,
  Signal,
  inject,
  makeEnvironmentProviders,
} from '@angular/core';
import { normalizeTokenName } from '@evolium-kit/toolkit/core';
import { EVO_TOAST_MESSAGES } from './toast.messages';
import { EvoToastRef } from './toast-ref';
import { EvoToastRegion } from './toast-region';
import { EVO_TOAST_OPTIONS, EvoToastOptions, EvoToastStore } from './toast.store';
import {
  EvoToastConfig,
  EvoToastContent,
  EvoToastPosition,
  EvoToastPromiseMessages,
} from './toast.types';

/**
 * Opções globais dos toasts (posição, limite, duração, tokens). Só é preciso para mudar
 * os valores por omissão: o serviço funciona sem isto.
 *
 * ```ts
 * provideEvoToasts({ position: 'top-end', limit: 4, duration: 6000 })
 * ```
 */
export function provideEvoToasts(opcoes: EvoToastOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: EVO_TOAST_OPTIONS, useValue: opcoes }]);
}

/** Atalhos por tom: a mensagem e, opcionalmente, o resto da configuração. */
type Resto = Omit<EvoToastConfig, 'message' | 'tone'>;

/**
 * Mostra toasts: notificações curtas que não bloqueiam a página.
 *
 * ```ts
 * const toasts = inject(EvoToastService);
 *
 * toasts.success('Registo guardado.');
 * toasts.error('Não foi possível guardar.', { action: { label: 'Tentar de novo', handler: guardar } });
 * await toasts.promise(this.api.enviar(), {
 *   loading: 'A enviar…',
 *   success: 'Enviado.',
 *   error: 'Falhou o envio.',
 * });
 * ```
 *
 * Os toasts vivem num overlay do CDK, por posição, e são anunciados aos leitores de
 * ecrã pelo `LiveAnnouncer` (`assertive` no erro, `polite` nos outros). No servidor não
 * mostra nada: devolve uma referência já fechada.
 */
@Injectable({ providedIn: 'root' })
export class EvoToastService {
  private readonly store = inject(EvoToastStore);
  private readonly overlay = inject(Overlay);
  private readonly contentorOverlays = inject(OverlayContainer);
  private readonly anunciador = inject(LiveAnnouncer);
  private readonly mensagens = inject(EVO_TOAST_MESSAGES);
  private readonly opcoes = inject(EVO_TOAST_OPTIONS);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly overlays = new Map<EvoToastPosition, OverlayRef>();
  /** Vê entrar overlays no contentor do CDK, para manter os toasts por cima dos modais. */
  private observador: MutationObserver | null = null;

  /** Os toasts abertos (visíveis ou em fila), do mais antigo para o mais recente. */
  readonly openToasts: Signal<readonly EvoToastRef[]> = this.store.refs;

  constructor() {
    // Uma posição sem toasts não deixa nenhum overlay vazio no `<body>`.
    const sub = this.store.removido.subscribe((posicao) => {
      if (this.store.temEm(posicao)) return;
      this.overlays.get(posicao)?.dispose();
      this.overlays.delete(posicao);
      if (!this.overlays.size) this.deixarDeVigiar();
    });
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      this.deixarDeVigiar();
      this.overlays.forEach((o) => o.dispose());
      this.overlays.clear();
    });
  }

  /**
   * Abre um toast (ou actualiza o que tem o mesmo `id`). Aceita só o texto.
   */
  show(config: EvoToastConfig | string): EvoToastRef {
    const cfg: EvoToastConfig = typeof config === 'string' ? { message: config } : config;

    if (!this.navegador) {
      const ref = new EvoToastRef(cfg.id ?? 'evo-toast-ssr', {
        update: () => {},
        dismiss: () => {},
      });
      ref._concluir('dismiss');
      return ref;
    }

    const { entrada, novo } = this.store.abrir(cfg);
    if (novo) {
      this.garantirOverlay(entrada.position);
      this.promoverSeCoberto(entrada.position);
    }
    this.anunciar(entrada.config());
    return entrada.ref;
  }

  success(message: EvoToastContent, config: Resto = {}): EvoToastRef {
    return this.show({ ...config, message, tone: 'success' });
  }

  error(message: EvoToastContent, config: Resto = {}): EvoToastRef {
    return this.show({ ...config, message, tone: 'error' });
  }

  warning(message: EvoToastContent, config: Resto = {}): EvoToastRef {
    return this.show({ ...config, message, tone: 'warning' });
  }

  info(message: EvoToastContent, config: Resto = {}): EvoToastRef {
    return this.show({ ...config, message, tone: 'info' });
  }

  /** Um toast de espera, que não fecha sozinho nem tem ×; `promise()` troca-o pelo resultado. */
  loading(message: EvoToastContent, config: Resto = {}): EvoToastRef {
    return this.show({ duration: 0, closable: false, ...config, message, tone: 'loading' });
  }

  /**
   * Mostra "a carregar" enquanto a promessa está pendente e troca-o por sucesso ou erro.
   * Devolve a própria promessa: o resultado (ou a rejeição) chega ao chamador intacto.
   */
  promise<T>(
    promessa: Promise<T>,
    mensagens: EvoToastPromiseMessages<T>,
    config: Resto = {},
  ): Promise<T> {
    const ref = this.loading(mensagens.loading, config);
    // `undefined` repõe a duração e o × por omissão do tom novo.
    const reposicao = { duration: config.duration, closable: config.closable };
    promessa.then(
      (valor) => {
        const m = mensagens.success;
        ref.update({
          ...reposicao,
          tone: 'success',
          message: typeof m === 'function' ? m(valor) : m,
        });
        this.reanunciar(ref);
      },
      (erro: unknown) => {
        const m = mensagens.error;
        ref.update({
          ...reposicao,
          tone: 'error',
          message: typeof m === 'function' ? m(erro) : m,
        });
        this.reanunciar(ref);
      },
    );
    return promessa;
  }

  /** Fecha o toast com esse `id`, ou todos se não houver `id`. */
  dismiss(id?: string): void {
    if (id === undefined) {
      this.store.pedirFechoDeTodos();
      return;
    }
    this.store
      .entradas()
      .find((e) => e.id === id)
      ?.ref.dismiss();
  }

  dismissAll(): void {
    this.store.pedirFechoDeTodos();
  }

  // ---------------------------------------------------------------- interno

  private reanunciar(ref: EvoToastRef): void {
    const entrada = this.store.entradas().find((e) => e.id === ref.id);
    if (entrada) this.anunciar(entrada.config());
  }

  /** Lê o toast aos leitores de ecrã: `assertive` só no erro, que interrompe. */
  private anunciar(config: EvoToastConfig): void {
    const texto = config.announce ?? this.textoParaAnunciar(config);
    if (!texto) return;
    void this.anunciador.announce(texto, config.tone === 'error' ? 'assertive' : 'polite');
  }

  private textoParaAnunciar(config: EvoToastConfig): string {
    const m = this.mensagens;
    const tom =
      config.tone === 'success'
        ? m.success
        : config.tone === 'error'
          ? m.error
          : config.tone === 'warning'
            ? m.warning
            : config.tone === 'info'
              ? m.info
              : config.tone === 'loading'
                ? m.loading
                : '';
    const partes = [config.message, config.description].filter(
      (p): p is string => typeof p === 'string' && p.trim() !== '',
    );
    // Um `<ng-template>` não se lê daqui: sem `announce` não há texto (ver `EvoToastConfig.announce`).
    if (!partes.length) return '';
    return [tom && `${tom}:`, ...partes].filter(Boolean).join(' ');
  }

  private garantirOverlay(posicao: EvoToastPosition): void {
    if (this.overlays.has(posicao)) return;

    const folga = 'var(--evo-toast-offset, var(--evo-space-lg))';
    const estrategia = this.overlay.position().global();
    if (posicao.startsWith('top')) estrategia.top(folga);
    else estrategia.bottom(folga);
    if (posicao.endsWith('start')) estrategia.start(folga);
    else if (posicao.endsWith('end')) estrategia.end(folga);
    else estrategia.centerHorizontally();

    const ref = this.overlay.create({
      positionStrategy: estrategia,
      scrollStrategy: this.overlay.scrollStrategies.noop(),
      panelClass: 'evo-toast-pane',
      disposeOnNavigation: false,
    });
    const painel = ref.attach(new ComponentPortal(EvoToastRegion));
    painel.setInput('position', posicao);

    // O contentor vive no fim do <body>: sem `[evoTokens]` por herança, só os do `provideEvoToasts()`.
    const host = ref.hostElement;
    for (const [nome, valor] of Object.entries(this.opcoes.tokens ?? {})) {
      host.style.setProperty(normalizeTokenName(nome), valor);
    }
    // No `host` (o `.cdk-global-overlay-wrapper`, que cria o contexto de empilhamento do overlay) e em
    // linha: o CSS do CDK, fora de qualquer `@layer`, ganharia a uma regra em camada. Acima do modal.
    host.style.zIndex = 'var(--evo-toast-z-index, 1600)';

    this.overlays.set(posicao, ref);
    this.vigiar();
  }

  // ------------------------------------------------- por cima dos modais

  /*
   * Os overlays do CDK são `popover="manual"`, ou seja, vivem no *top layer* do navegador, onde
   * manda a ordem de `showPopover()` e **não** o `z-index`. Um modal aberto depois do contentor
   * dos toasts fica por cima deles: escurece-os e apanha os cliques. Para os manter por cima,
   * o contentor é re-promovido (esconde, vai para o fim do contentor do CDK, mostra) sempre que
   * entra um overlay com fundo depois dele. O jsdom não tem top layer: isto só se vê no navegador.
   */

  private vigiar(): void {
    if (this.observador || typeof MutationObserver === 'undefined') return;
    this.observador = new MutationObserver((registos) => {
      const entrouAlgo = registos.some((r) => r.addedNodes.length > 0);
      // Depois do `attach()` do overlay novo, que é quando ele faz `showPopover()`.
      if (entrouAlgo) setTimeout(() => this.overlays.forEach((_, p) => this.promoverSeCoberto(p)));
    });
    this.observador.observe(this.contentorOverlays.getContainerElement(), { childList: true });
  }

  private deixarDeVigiar(): void {
    this.observador?.disconnect();
    this.observador = null;
  }

  private promoverSeCoberto(posicao: EvoToastPosition): void {
    const host = this.overlays.get(posicao)?.hostElement;
    if (!host?.parentElement || !abertoNoTopLayer(host)) return;

    let coberto = false;
    for (let n = host.nextElementSibling; n; n = n.nextElementSibling) {
      if (n.querySelector('.cdk-overlay-backdrop')) coberto = true;
    }
    if (!coberto) return;

    const contentor = host.parentElement;
    host.hidePopover();
    contentor.appendChild(host);
    host.showPopover();
    // O esconder/mostrar repete as animações CSS: a barra de tempo recomeça, por isso o tempo
    // dos toasts que a têm recomeça também (senão a barra e o relógio ficavam desfasados).
    this.store.reiniciarBarras(posicao);
  }
}

/** `true` se o elemento é um popover aberto (no top layer). Falso onde não há popovers (jsdom, SSR). */
function abertoNoTopLayer(el: HTMLElement): boolean {
  try {
    return el.matches(':popover-open');
  } catch {
    return false;
  }
}
