import { DOCUMENT, NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  TemplateRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  output,
  signal,
  untracked,
} from '@angular/core';
import { EvoButton } from '../button/evo-button';
import { EVO_TOAST_MESSAGES } from './toast.messages';
import { EvoToastRef } from './toast-ref';
import {
  EvoToastAction,
  EvoToastCloseReason,
  EvoToastContent,
  EvoToastTemplateContext,
  EvoToastTone,
} from './toast.types';

let proximoId = 0;

/** Lê a duração da animação de saída (`0.15s`, `150ms`) em ms; `0` se não houver. */
function duracaoDaAnimacao(el: HTMLElement): number {
  const valor = getComputedStyle(el).animationDuration.split(',')[0]?.trim() ?? '';
  const n = parseFloat(valor);
  if (Number.isNaN(n)) return 0;
  return valor.endsWith('ms') ? n : n * 1000;
}

/**
 * Um toast: uma notificação curta que não bloqueia a página. Normalmente abre-se pelo
 * `EvoToastService`, que o desenha num overlay; a tag serve para o pré-visualizar e para
 * quem queira o cartão num sítio fixo da página.
 *
 * ```html
 * <evo-toast tone="success" message="Guardado." [duration]="5000" />
 * ```
 *
 * O cartão trata do tempo (pausa com rato, foco e separador oculto), do Escape e dos
 * botões; **não** anuncia aos leitores de ecrã — isso é do serviço.
 *
 * Aparência por `--evo-toast-*`. Ver README.md desta pasta.
 */
@Component({
  selector: 'evo-toast',
  imports: [NgTemplateOutlet, EvoButton],
  template: `
    @if (icone() !== false) {
      <span class="evo-toast__icon" aria-hidden="true">
        @if (modeloIcone(); as modelo) {
          <ng-container [ngTemplateOutlet]="modelo" [ngTemplateOutletContext]="contexto()" />
        } @else {
          @switch (tom()) {
            @case ('success') {
              <svg viewBox="0 0 24 24" class="evo-toast__svg">
                <circle cx="12" cy="12" r="10" />
                <path d="m8 12.5 3 3 5-6" />
              </svg>
            }
            @case ('error') {
              <svg viewBox="0 0 24 24" class="evo-toast__svg">
                <circle cx="12" cy="12" r="10" />
                <path d="m9 9 6 6m0-6-6 6" />
              </svg>
            }
            @case ('warning') {
              <svg viewBox="0 0 24 24" class="evo-toast__svg">
                <path d="M12 3.5 2.5 20h19z" />
                <path d="M12 10v5m0 3v.01" />
              </svg>
            }
            @case ('info') {
              <svg viewBox="0 0 24 24" class="evo-toast__svg">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 11v6m0-10v.01" />
              </svg>
            }
            @case ('loading') {
              <span class="evo-toast__spinner"></span>
            }
          }
        }
      </span>
    }

    <div class="evo-toast__content">
      @if (rotuloDoTom(); as rotulo) {
        <span class="evo-toast__tone">{{ rotulo }}: </span>
      }
      <div class="evo-toast__message" [id]="id + '-m'">
        @if (modeloMensagem(); as modelo) {
          <ng-container [ngTemplateOutlet]="modelo" [ngTemplateOutletContext]="contexto()" />
        } @else {
          {{ textoMensagem() }}
        }
      </div>
      @if (description(); as d) {
        <div class="evo-toast__description">
          @if (modeloDescricao(); as modelo) {
            <ng-container [ngTemplateOutlet]="modelo" [ngTemplateOutletContext]="contexto()" />
          } @else {
            {{ d }}
          }
        </div>
      }
    </div>

    @if (action(); as acao) {
      <button
        evoButton
        class="evo-toast__action"
        type="button"
        variant="ghost"
        size="sm"
        (click)="aoClicarAccao($event)"
      >
        {{ acao.label }}
      </button>
    }

    @if (closable()) {
      <button
        evoButton
        class="evo-toast__close"
        type="button"
        variant="ghost"
        size="sm"
        [attr.aria-label]="mensagens.close"
        (click)="pedirFecho('close-button')"
      >
        <svg viewBox="0 0 24 24" class="evo-toast__svg" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      </button>
    }

    @if (showProgress() && duration() > 0) {
      <!-- Um elemento novo por versão reinicia a animação da barra. -->
      @for (v of [version()]; track v) {
        <span
          class="evo-toast__progress"
          aria-hidden="true"
          [style.animation-duration.ms]="duration()"
        ></span>
      }
    }
  `,
  styleUrl: './toast.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-toast',
    role: 'group',
    '[attr.aria-labelledby]': 'id + "-m"',
    '[attr.data-evo-tone]': 'tom()',
    '[attr.data-evo-closing]': 'closing() ? "" : null',
    '[attr.data-evo-paused]': 'pausado() ? "" : null',
    '(pointerenter)': 'aoEntrarRato($event)',
    '(pointerleave)': 'aoSairRato($event)',
    '(focusin)': 'foco.set(true)',
    '(focusout)': 'aoPerderFoco($event)',
    '(keydown.escape)': 'pedirFecho("escape")',
    '(click)': 'aoClicar($event)',
  },
})
export class EvoToast {
  readonly tone = input<EvoToastTone>('neutral');
  readonly message = input<EvoToastContent>('');
  readonly description = input<EvoToastContent | null>(null);
  /** Ícone próprio (`<ng-template>`); `false` esconde-o. Sem isto, o do tom. */
  readonly icon = input<TemplateRef<EvoToastTemplateContext> | false | null>(null);
  readonly action = input<EvoToastAction | null>(null);
  readonly closable = input(true, { transform: booleanAttribute });
  /** Milissegundos até pedir o fecho; `0` não fecha sozinho. */
  readonly duration = input(0, { transform: numberAttribute });
  readonly showProgress = input(false, { transform: booleanAttribute });
  readonly dismissOnClick = input(false, { transform: booleanAttribute });
  /** Sobe quando o toast é actualizado: reinicia o tempo e a barra. */
  readonly version = input(0, { transform: numberAttribute });
  /** Faz a animação de saída e emite `closed`. */
  readonly closing = input(false, { transform: booleanAttribute });
  /** A referência, entregue aos `<ng-template>` como `let-ref`. */
  readonly ref = input<EvoToastRef | null>(null);

  /** O utilizador (ou o tempo) quer fechar; quem manda no estado decide e põe `closing`. */
  readonly closeRequested = output<EvoToastCloseReason>();
  /** O botão de acção foi clicado. */
  readonly actionClicked = output<void>();
  /** A animação de saída acabou: pode sair do DOM. */
  readonly closed = output<void>();

  protected readonly mensagens = inject(EVO_TOAST_MESSAGES);
  protected readonly id = `evo-toast-card-${proximoId++}`;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly documento = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly foco = signal(false);
  private readonly rato = signal(false);
  private readonly oculto = signal(false);
  /** O tempo pára enquanto o utilizador está a ler: rato, foco ou separador escondido. */
  protected readonly pausado = computed(() => this.rato() || this.foco() || this.oculto());

  protected readonly tom = computed(() => this.tone());
  protected readonly icone = computed(() => this.icon());
  protected readonly modeloIcone = computed(() => {
    const i = this.icon();
    return i instanceof TemplateRef ? i : null;
  });
  protected readonly modeloMensagem = computed(() => {
    const m = this.message();
    return m instanceof TemplateRef ? m : null;
  });
  protected readonly modeloDescricao = computed(() => {
    const d = this.description();
    return d instanceof TemplateRef ? d : null;
  });
  protected readonly textoMensagem = computed(() => {
    const m = this.message();
    return typeof m === 'string' ? m : '';
  });
  protected readonly contexto = computed<EvoToastTemplateContext>(() => ({
    $implicit: this.ref() as EvoToastRef,
  }));

  /** O tom dito em voz alta antes da mensagem; os tons sem nome (neutro, personalizados) não dizem nada. */
  protected readonly rotuloDoTom = computed(() => {
    const t = this.tone();
    const m = this.mensagens;
    return t === 'success'
      ? m.success
      : t === 'error'
        ? m.error
        : t === 'warning'
          ? m.warning
          : t === 'info'
            ? m.info
            : t === 'loading'
              ? m.loading
              : null;
  });

  private restante = 0;
  private inicio = 0;
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private saida: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    afterNextRender(() => {
      const aoMudarVisibilidade = () =>
        this.oculto.set(this.documento.visibilityState === 'hidden');
      aoMudarVisibilidade();
      this.documento.addEventListener('visibilitychange', aoMudarVisibilidade);
      this.destroyRef.onDestroy(() =>
        this.documento.removeEventListener('visibilitychange', aoMudarVisibilidade),
      );
    });
    this.destroyRef.onDestroy(() => {
      this.parar();
      if (this.saida !== null) clearTimeout(this.saida);
    });

    // Os três efeitos abaixo empurram estado para temporizadores e para o DOM (objectos
    // imperativos) — não sincronizam signals.

    // Nova duração ou toast actualizado: o tempo recomeça do princípio.
    effect(() => {
      const d = this.duration();
      this.version();
      untracked(() => {
        this.parar();
        this.restante = d;
        this.arrancar();
      });
    });

    // Pausar e retomar mantêm o que falta.
    effect(() => {
      this.pausado();
      this.closing();
      untracked(() => {
        this.parar();
        this.arrancar();
      });
    });

    // Saída: espera pela animação (a duração vem do CSS; sem animação, ou com
    // `prefers-reduced-motion`, é 0 e sai logo).
    effect(() => {
      if (!this.closing()) return;
      untracked(() => {
        if (this.saida !== null) return;
        const ms = this.navegador ? duracaoDaAnimacao(this.host) : 0;
        this.saida = setTimeout(() => this.closed.emit(), ms);
      });
    });
  }

  protected pedirFecho(motivo: EvoToastCloseReason): void {
    if (!this.closing()) this.closeRequested.emit(motivo);
  }

  protected aoClicarAccao(evento: Event): void {
    evento.stopPropagation();
    this.actionClicked.emit();
  }

  protected aoClicar(evento: MouseEvent): void {
    if (!this.dismissOnClick()) return;
    // Os botões têm o seu efeito; o resto do cartão fecha-o.
    if ((evento.target as Element | null)?.closest('button, a, input, select, textarea')) return;
    this.pedirFecho('click');
  }

  protected aoEntrarRato(evento: PointerEvent): void {
    if (evento.pointerType !== 'touch') this.rato.set(true);
  }

  protected aoSairRato(evento: PointerEvent): void {
    if (evento.pointerType !== 'touch') this.rato.set(false);
  }

  protected aoPerderFoco(evento: FocusEvent): void {
    // Passar o foco de um botão do cartão para outro não é sair.
    if (!this.host.contains(evento.relatedTarget as Node | null)) this.foco.set(false);
  }

  private parar(): void {
    if (this.temporizador === null) return;
    clearTimeout(this.temporizador);
    this.temporizador = null;
    this.restante = Math.max(0, this.restante - (Date.now() - this.inicio));
  }

  private arrancar(): void {
    if (!this.navegador || this.closing() || this.pausado()) return;
    if (this.duration() <= 0 || this.restante <= 0) return;
    this.inicio = Date.now();
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      this.restante = 0;
      this.pedirFecho('timeout');
    }, this.restante);
  }
}
