import { AriaDescriber, FocusMonitor } from '@angular/cdk/a11y';
import { ESCAPE, hasModifierKey } from '@angular/cdk/keycodes';
import {
  ConnectedPosition,
  FlexibleConnectedPositionStrategy,
  Overlay,
  OverlayRef,
} from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  TemplateRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  numberAttribute,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { tokensEmLinha } from '../modal/modal-overlay';

export type EvoTooltipPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end';

export type EvoTooltipSize = 'sm' | 'md' | 'lg' | (string & {});

/** O que um tooltip mostra: texto simples, ou um `<ng-template>` com conteúdo rico. */
export type EvoTooltipContent = string | TemplateRef<unknown> | null | undefined;

let proximoId = 0;

/** Quando o último tooltip fechou: dentro desta janela vale o `enterNextDelay`. */
let fechouEm = 0;
const JANELA_ENTRE_TOOLTIPS_MS = 500;

/**
 * Folga ao passar o ponteiro do gatilho para o painel (WCAG 1.4.13, "hoverable"):
 * somada ao `leaveDelay`, só ao sair com o rato.
 */
const TOLERANCIA_PONTEIRO_MS = 100;

/**
 * O painel de um tooltip. É desenhado por `EvoTooltip` num overlay do CDK —
 * não se usa à mão.
 */
@Component({
  selector: 'evo-tooltip-panel',
  imports: [NgTemplateOutlet],
  template: `
    <div class="evo-tooltip__body">
      @if (modelo(); as m) {
        <ng-container [ngTemplateOutlet]="m" />
      } @else {
        {{ texto() }}
      }
      @if (arrow()) {
        <span class="evo-tooltip__arrow" aria-hidden="true"></span>
      }
    </div>
  `,
  styleUrl: './tooltip.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-tooltip',
    role: 'tooltip',
    '[id]': 'painelId()',
    '[attr.data-evo-size]': 'size()',
    '[attr.data-evo-placement]': 'placement()',
    '[attr.data-evo-arrow]': 'arrow() ? "" : null',
  },
})
export class EvoTooltipPanel {
  readonly painelId = input.required<string>();
  readonly texto = input<string | null>(null);
  readonly modelo = input<TemplateRef<unknown> | null>(null);
  readonly size = input<EvoTooltipSize>('md');
  readonly placement = input<EvoTooltipPlacement>('bottom');
  readonly arrow = input(false);
}

/** O lado do gatilho onde o painel fica, e como se alinha. */
function posicoesDe(placement: EvoTooltipPlacement): ConnectedPosition {
  const [lado, alinhamento = 'centro'] = placement.split('-') as [
    'top' | 'bottom' | 'left' | 'right',
    ('start' | 'end' | 'centro')?,
  ];
  if (lado === 'top' || lado === 'bottom') {
    const x = alinhamento === 'centro' ? 'center' : alinhamento;
    return lado === 'top'
      ? { originX: x, originY: 'top', overlayX: x, overlayY: 'bottom' }
      : { originX: x, originY: 'bottom', overlayX: x, overlayY: 'top' };
  }
  const y = alinhamento === 'centro' ? 'center' : alinhamento === 'start' ? 'top' : 'bottom';
  return lado === 'left'
    ? { originX: 'start', originY: y, overlayX: 'end', overlayY: y }
    : { originX: 'end', originY: y, overlayX: 'start', overlayY: y };
}

const OPOSTO: Record<string, string> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
};

/** A preferida e a do lado oposto (com o mesmo alinhamento), para virar junto à borda. */
function colocacoesPara(placement: EvoTooltipPlacement): EvoTooltipPlacement[] {
  const [lado, alinhamento] = placement.split('-');
  const oposta = [OPOSTO[lado], alinhamento].filter(Boolean).join('-') as EvoTooltipPlacement;
  return [placement, oposta];
}

/**
 * Dica de contexto: texto (ou conteúdo rico) que aparece ao passar o rato ou ao
 * focar, por teclado, o elemento onde se põe.
 *
 * ```html
 * <button evoButton evoTooltip="Guardar as alterações">Guardar</button>
 * <button evoButton aria-label="Apagar" evoTooltip="Apagar" evoTooltipLabel>…</button>
 * <span [evoTooltip]="detalhe" evoTooltipPlacement="right-start" evoTooltipArrow>?</span>
 * <ng-template #detalhe><strong>NIF</strong> sem espaços.</ng-template>
 * ```
 *
 * **Descreve, não rotula:** por omissão o texto liga-se ao gatilho por
 * `aria-describedby` e o nome acessível continua a ser o do próprio elemento.
 * Para um elemento sem texto visível (um botão só com ícone) use
 * `evoTooltipLabel`, que o usa como `aria-label`.
 *
 * Um elemento `disabled` não recebe eventos do rato: ponha o tooltip num
 * envólucro (`<span [evoTooltip]="…"><button disabled>…</button></span>`).
 *
 * Aparência por `--evo-tooltip-*`. Ver README.md desta pasta.
 */
@Directive({
  selector: '[evoTooltip]',
  exportAs: 'evoTooltip',
  host: {
    '(pointerenter)': 'aoEntrarRato($event)',
    '(pointerleave)': 'aoSairRato($event)',
    '(pointermove)': 'aoMoverRato($event)',
  },
})
export class EvoTooltip {
  /** O conteúdo: texto, ou um `<ng-template>`. Vazio ou `null` não mostra nada. */
  readonly content = input<EvoTooltipContent>(null, { alias: 'evoTooltip' });
  readonly placement = input<EvoTooltipPlacement>('bottom', { alias: 'evoTooltipPlacement' });
  readonly size = input<EvoTooltipSize>('md', { alias: 'evoTooltipSize' });
  readonly arrow = input(false, { alias: 'evoTooltipArrow', transform: booleanAttribute });
  /** O painel acompanha o cursor enquanto este está sobre o elemento. */
  readonly followCursor = input(false, {
    alias: 'evoTooltipFollowCursor',
    transform: booleanAttribute,
  });
  readonly disabled = input(false, { alias: 'evoTooltipDisabled', transform: booleanAttribute });
  /** Atraso (ms) até aparecer. */
  readonly enterDelay = input(100, { alias: 'evoTooltipEnterDelay', transform: numberAttribute });
  /** Atraso (ms) até desaparecer, ao sair com o rato. */
  readonly leaveDelay = input(0, { alias: 'evoTooltipLeaveDelay', transform: numberAttribute });
  /** Atraso (ms) até aparecer logo depois de outro tooltip ter fechado. */
  readonly enterNextDelay = input(0, {
    alias: 'evoTooltipEnterNextDelay',
    transform: numberAttribute,
  });
  /**
   * Usa o texto como nome acessível (`aria-label`) em vez de descrição. Só para
   * elementos sem texto visível: com texto, o nome visível deixaria de contar
   * (WCAG 2.5.3). Um `<ng-template>` não pode ser rótulo.
   */
  readonly asLabel = input(false, { alias: 'evoTooltipLabel', transform: booleanAttribute });
  /** Aberto ou fechado. Suporta `[(evoTooltipOpen)]`; por omissão abre sozinho. */
  readonly open = model(false, { alias: 'evoTooltipOpen' });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly overlay = inject(Overlay);
  private readonly ariaDescriber = inject(AriaDescriber);
  private readonly focusMonitor = inject(FocusMonitor);
  private readonly destroyRef = inject(DestroyRef);
  private readonly navegador = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly painelId = `evo-tooltip-${proximoId++}`;
  private overlayRef: OverlayRef | null = null;
  private painel: ComponentRef<EvoTooltipPanel> | null = null;
  private subscricoes: Subscription[] = [];
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private ultimoPonteiro: { x: number; y: number } | null = null;

  /** O que o `aria-label`/`AriaDescriber` aplicaram, para desfazer. */
  private rotuloAplicado = false;
  private descricaoAplicada: string | null = null;

  protected readonly texto = computed<string | null>(() => {
    const c = this.content();
    if (typeof c !== 'string') return null;
    return c.trim() || null;
  });
  protected readonly modelo = computed<TemplateRef<unknown> | null>(() => {
    const c = this.content();
    return c instanceof TemplateRef ? c : null;
  });
  private readonly temConteudo = computed(() => !!this.texto() || !!this.modelo());

  constructor() {
    afterNextRender(() => {
      // O foco só abre o tooltip se veio do teclado (ou de código): um clique que dá foco não.
      this.focusMonitor
        .monitor(this.host)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((origem) => {
          if (origem === 'keyboard' || origem === 'program') this.pedirAbrir();
          else if (origem === null) this.fechar();
        });
    });
    this.destroyRef.onDestroy(() => {
      this.focusMonitor.stopMonitoring(this.host);
      this.limparTemporizador();
      this.desfazerAria();
      this.destruirOverlay();
    });

    // Estes dois efeitos empurram estado para objectos imperativos (o `AriaDescriber`
    // e o overlay do CDK) — não sincronizam signals.
    effect(() => {
      const texto = this.texto();
      const comoRotulo = this.asLabel();
      if (!this.navegador) return;
      untracked(() => {
        this.desfazerAria();
        if (!texto) return;
        if (comoRotulo) {
          this.host.setAttribute('aria-label', texto);
          this.rotuloAplicado = true;
        } else {
          this.ariaDescriber.describe(this.host, texto);
          this.descricaoAplicada = texto;
        }
      });
    });

    effect(() => {
      const aberto = this.open();
      const pode = this.temConteudo() && !this.disabled();
      if (!this.navegador) return;
      untracked(() => {
        if (aberto && pode) this.abrir();
        else this.fechar();
      });
    });

    effect(() => {
      const texto = this.texto();
      const modelo = this.modelo();
      const size = this.size();
      const arrow = this.arrow();
      const placement = this.placement();
      untracked(() => {
        if (!this.painel) return;
        this.painel.setInput('texto', texto);
        this.painel.setInput('modelo', modelo);
        this.painel.setInput('size', size);
        this.painel.setInput('arrow', arrow);
        // A posição pode mudar o `placement` real (virar); só repomos o pedido se não há overlay a decidir.
        if (!this.overlayRef) this.painel.setInput('placement', placement);
        this.overlayRef?.updatePosition();
      });
    });
  }

  // ------------------------------------------------------------------ rato

  protected aoEntrarRato(evento: PointerEvent): void {
    if (evento.pointerType === 'touch') return;
    this.ultimoPonteiro = { x: evento.clientX, y: evento.clientY };
    this.pedirAbrir();
  }

  protected aoSairRato(evento: PointerEvent): void {
    if (evento.pointerType === 'touch') return;
    this.pedirFechar(this.leaveDelay() + TOLERANCIA_PONTEIRO_MS);
  }

  protected aoMoverRato(evento: PointerEvent): void {
    if (!this.followCursor() || evento.pointerType === 'touch') return;
    this.ultimoPonteiro = { x: evento.clientX, y: evento.clientY };
    const estrategia = this.overlayRef?.getConfig().positionStrategy as
      FlexibleConnectedPositionStrategy | undefined;
    if (!estrategia) return;
    estrategia.setOrigin({ x: evento.clientX, y: evento.clientY });
    this.overlayRef?.updatePosition();
  }

  // ----------------------------------------------------------- abrir/fechar

  private pedirAbrir(): void {
    if (this.disabled() || !this.temConteudo()) return;
    this.limparTemporizador();
    if (this.overlayRef) return;
    const recente = Date.now() - fechouEm < JANELA_ENTRE_TOOLTIPS_MS;
    this.agendar(() => this.abrir(), recente ? this.enterNextDelay() : this.enterDelay());
  }

  private pedirFechar(ms: number): void {
    this.limparTemporizador();
    this.agendar(() => this.fechar(), ms);
  }

  private agendar(accao: () => void, ms: number): void {
    if (ms <= 0) {
      accao();
      return;
    }
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      accao();
    }, ms);
  }

  private limparTemporizador(): void {
    if (this.temporizador !== null) clearTimeout(this.temporizador);
    this.temporizador = null;
  }

  private abrir(): void {
    if (this.overlayRef || !this.navegador || this.disabled() || !this.temConteudo()) return;

    const colocacoes = colocacoesPara(this.placement());
    const posicoes = colocacoes.map(posicoesDe);
    const origem = this.followCursor() && this.ultimoPonteiro ? this.ultimoPonteiro : this.host;
    const estrategia = this.overlay
      .position()
      .flexibleConnectedTo(origem)
      .withPositions(posicoes)
      .withFlexibleDimensions(false)
      .withPush(true);

    const ref = this.overlay.create({
      positionStrategy: estrategia,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      panelClass: 'evo-tooltip-pane',
      disposeOnNavigation: true,
    });
    const painel = ref.attach(new ComponentPortal(EvoTooltipPanel));
    painel.setInput('painelId', this.painelId);
    painel.setInput('texto', this.texto());
    painel.setInput('modelo', this.modelo());
    painel.setInput('size', this.size());
    painel.setInput('arrow', this.arrow());
    painel.setInput('placement', colocacoes[0]);

    // O painel vive no fim do <body>, fora da árvore do gatilho: copia os `[evoTokens]` em
    // linha para o `.cdk-overlay-pane` (e não para o painel), para o `z-index` também os ler.
    const pane = ref.overlayElement;
    for (const [nome, valor] of Object.entries(tokensEmLinha(this.host))) {
      pane.style.setProperty(nome, valor);
    }
    // Inline porque o CSS do CDK, fora de qualquer `@layer`, ganharia a uma regra em camada.
    pane.style.zIndex = 'var(--evo-tooltip-z-index, 1500)';

    this.subscricoes = [
      // O painel aceita o ponteiro (WCAG 1.4.13): sair do gatilho para ele não fecha, e o
      // espaço entre os dois (a margem do painel) também conta como estar sobre ele.
      listener(pane, 'pointerenter', (e) => {
        if ((e as PointerEvent).pointerType !== 'touch') this.limparTemporizador();
      }),
      listener(pane, 'pointerleave', (e) => {
        if ((e as PointerEvent).pointerType !== 'touch') {
          this.pedirFechar(this.leaveDelay() + TOLERANCIA_PONTEIRO_MS);
        }
      }),
      // Só o overlay do topo recebe o teclado: o Escape fecha o tooltip e não o modal por baixo.
      ref.keydownEvents().subscribe((e) => {
        if (e.keyCode === ESCAPE && !hasModifierKey(e)) {
          e.preventDefault();
          this.fechar();
        }
      }),
      // Ao virar junto à borda, o painel (e a seta) têm de saber o lado real.
      estrategia.positionChanges.subscribe((mudanca) => {
        const i = posicoes.indexOf(mudanca.connectionPair);
        if (i >= 0) painel.setInput('placement', colocacoes[i]);
      }),
    ];

    this.overlayRef = ref;
    this.painel = painel;
    if (this.modelo()) this.ligarPainel();
    if (!this.open()) this.open.set(true);
  }

  private fechar(): void {
    this.limparTemporizador();
    if (!this.overlayRef) {
      if (this.open()) this.open.set(false);
      return;
    }
    this.destruirOverlay();
    fechouEm = Date.now();
    if (this.open()) this.open.set(false);
  }

  private destruirOverlay(): void {
    this.subscricoes.forEach((s) => s.unsubscribe());
    this.subscricoes = [];
    this.desligarPainel();
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.painel = null;
  }

  // ------------------------------------------------------------------- ARIA

  /**
   * Um texto fica ligado ao gatilho (`AriaDescriber`) mesmo com o tooltip fechado. Um
   * `<ng-template>` só existe como painel: o `aria-describedby` aponta-lhe enquanto está aberto.
   */
  private ligarPainel(): void {
    const actual = this.host.getAttribute('aria-describedby');
    const ids = new Set((actual ?? '').split(/\s+/).filter(Boolean));
    ids.add(this.painelId);
    this.host.setAttribute('aria-describedby', [...ids].join(' '));
  }

  private desligarPainel(): void {
    const ids = (this.host.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter((id) => id && id !== this.painelId);
    if (ids.length) this.host.setAttribute('aria-describedby', ids.join(' '));
    else this.host.removeAttribute('aria-describedby');
  }

  private desfazerAria(): void {
    if (this.rotuloAplicado) {
      this.host.removeAttribute('aria-label');
      this.rotuloAplicado = false;
    }
    if (this.descricaoAplicada !== null) {
      this.ariaDescriber.removeDescription(this.host, this.descricaoAplicada);
      this.descricaoAplicada = null;
    }
  }
}

function listener(alvo: HTMLElement, tipo: string, fn: (e: Event) => void): Subscription {
  alvo.addEventListener(tipo, fn);
  return new Subscription(() => alvo.removeEventListener(tipo, fn));
}
