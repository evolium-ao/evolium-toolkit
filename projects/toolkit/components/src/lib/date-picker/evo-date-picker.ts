import { hasModifierKey } from '@angular/cdk/keycodes';
import {
  CdkConnectedOverlay,
  ConnectedPosition,
  ConnectedOverlayPositionChange,
} from '@angular/cdk/overlay';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  model,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ControlValueAccessor,
  NgControl,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { EvoSize } from '../component-types';
import { EvoButton } from '../button/evo-button';
import { EvoTextField } from '../text-field/evo-text-field';
import { evoMaskLength } from '../text-field/text-field.mask';
import { EVO_DATE_PICKER_MESSAGES } from './date-picker.messages';
import {
  EvoDateParts,
  addDays,
  addMonths,
  compareDates,
  dateFormatToMask,
  dayOfWeek,
  daysInMonth,
  evoDate,
  formatDate,
  fullDateLabel,
  isoWeek,
  localeFirstDay,
  monthGrid,
  monthName,
  monthYearLabel,
  parseDateFormat,
  parseDateText,
  parseIsoDate,
  sameDate,
  toIsoDate,
  weekdayNames,
  yearBlockStart,
} from './date-picker.utils';

type Vista = 'dia' | 'mes' | 'ano';

/** O que está mal numa data: a chave do erro (`evoDate…`) e o seu detalhe. */
interface ErroData {
  readonly chave: string;
  readonly detalhe: unknown;
}

const POSICOES: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
];

let proximoId = 0;

/**
 * Campo de data com calendário: uma caixa de texto com **máscara** (`dd/MM/yyyy`) e um
 * painel com as vistas dia → mês → ano. Compõe o `EvoTextField` (etiqueta, ajuda, erro,
 * tamanhos, `clearable`…) e o `EvoButton`.
 *
 * O valor é uma **string ISO** (`'2026-11-20'`) ou `null`; o texto mostra-se no `format`.
 * Funciona sozinho (`[(value)]`) ou num formulário (`formControlName`, `[(ngModel)]`).
 * Texto incompleto, impossível ou fora de `min`/`max` dá `null` e um erro visível.
 *
 * ```html
 * <evo-date-picker formControlName="nascimento" label="Data de nascimento" [max]="hoje" />
 * <evo-date-picker [(value)]="ate" label="Até à data" format="yyyy-MM-dd" clearable />
 * ```
 *
 * Teclado: ↓ (ou Alt+↓) e o botão abrem o painel; no painel as setas movem o dia (±1, ±7),
 * PageUp/PageDown o mês, Ctrl+PageUp/PageDown o ano, Home/End o início/fim da semana;
 * Enter ou Espaço escolhem; Escape fecha. **O Enter nunca submete o formulário** neste campo.
 */
@Component({
  selector: 'evo-date-picker',
  imports: [EvoTextField, EvoButton, CdkConnectedOverlay],
  template: `
    <evo-text-field
      class="evo-date-picker__campo"
      type="text"
      autocomplete="off"
      [label]="label()"
      [hideLabel]="hideLabel()"
      [hint]="hint()"
      [placeholder]="placeholderEfectivo()"
      [size]="size()"
      [optional]="optional()"
      [required]="obrigatorio()"
      [disabled]="inactivo()"
      [readonly]="readonly()"
      [clearable]="clearable()"
      [error]="mensagemErro()"
      [mask]="mascara()"
      [value]="texto()"
      (valueChange)="aoEscrever($event)"
      (keydown)="aoTeclarCampo($event)"
      (click)="aoClicarCampo($event)"
    >
      <button
        slot="suffix"
        evoButton
        variant="ghost"
        size="sm"
        type="button"
        class="evo-date-picker__abrir"
        aria-haspopup="dialog"
        [disabled]="inactivo() || readonly()"
        [attr.aria-label]="aberto() ? mensagens.closeCalendar : mensagens.openCalendar"
        [attr.aria-expanded]="aberto()"
        [attr.aria-controls]="aberto() ? painelId : null"
        (click)="alternar()"
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      </button>
    </evo-text-field>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origem()"
      [cdkConnectedOverlayOpen]="aberto()"
      [cdkConnectedOverlayPositions]="posicoes"
      [cdkConnectedOverlayUsePopover]="'inline'"
      [cdkConnectedOverlayDisableClose]="true"
      (overlayOutsideClick)="aoClicarFora($event)"
      (overlayKeydown)="aoTeclarOverlay($event)"
      (positionChange)="aoPosicionar($event)"
      (detach)="aoSoltar()"
    >
      <div
        class="evo-date-picker__panel"
        role="dialog"
        tabindex="-1"
        [id]="painelId"
        [attr.aria-label]="mensagens.dialogLabel"
        [attr.data-evo-side]="lado()"
        [attr.data-evo-view]="vista()"
        (keydown)="aoTeclarPainel($event)"
        (focusout)="aoPerderFoco($event)"
      >
        <div class="evo-date-picker__header">
          <button
            evoButton
            variant="ghost"
            size="sm"
            type="button"
            class="evo-date-picker__nav"
            [attr.aria-label]="rotuloAnterior()"
            (click)="navegar(-1)"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            class="evo-date-picker__label"
            aria-live="polite"
            [disabled]="vista() === 'ano'"
            [attr.aria-label]="rotuloDoRotulo()"
            (click)="subirVista()"
          >
            {{ rotulo() }}
          </button>
          <button
            evoButton
            variant="ghost"
            size="sm"
            type="button"
            class="evo-date-picker__nav"
            [attr.aria-label]="rotuloSeguinte()"
            (click)="navegar(1)"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        @switch (vista()) {
          @case ('dia') {
            <table class="evo-date-picker__grid" role="grid" [attr.aria-label]="rotulo()">
              <thead>
                <tr>
                  @if (weekNumbers()) {
                    <th class="evo-date-picker__semana" scope="col">{{ mensagens.weekNumber }}</th>
                  }
                  @for (dia of diasDaSemana(); track $index) {
                    <th class="evo-date-picker__dia-semana" scope="col" [attr.abbr]="dia.long">
                      {{ dia.short }}
                    </th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (semana of semanas(); track $index) {
                  <tr>
                    @if (weekNumbers()) {
                      <th class="evo-date-picker__semana" scope="row">
                        {{ numeroDaSemana(semana) }}
                      </th>
                    }
                    @for (c of semana; track $index) {
                      <td
                        role="gridcell"
                        [attr.aria-selected]="ehSeleccionado(c.date) ? 'true' : null"
                      >
                        <button
                          type="button"
                          class="evo-date-picker__dia"
                          [attr.data-iso]="iso(c.date)"
                          [attr.data-evo-outside]="c.outside ? '' : null"
                          [attr.data-evo-today]="ehHoje(c.date) ? '' : null"
                          [attr.data-evo-selected]="ehSeleccionado(c.date) ? '' : null"
                          [attr.data-evo-disabled]="bloqueado(c.date) ? '' : null"
                          [attr.aria-disabled]="bloqueado(c.date) ? 'true' : null"
                          [attr.aria-current]="ehHoje(c.date) ? 'date' : null"
                          [attr.aria-label]="rotuloDia(c.date)"
                          [attr.tabindex]="ehFoco(c.date) ? 0 : -1"
                          (click)="escolherDia(c.date)"
                        >
                          {{ c.date.d }}
                        </button>
                      </td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          }
          @case ('mes') {
            <div
              class="evo-date-picker__celulas"
              data-evo-cols="3"
              role="group"
              [attr.aria-label]="mes().y"
            >
              @for (m of meses; track m) {
                <button
                  type="button"
                  class="evo-date-picker__celula"
                  [attr.data-evo-selected]="mesSeleccionado(m) ? '' : null"
                  [attr.tabindex]="m === mes().m ? 0 : -1"
                  (click)="escolherMes(m)"
                >
                  {{ nomeDoMes(m) }}
                </button>
              }
            </div>
          }
          @case ('ano') {
            <div
              class="evo-date-picker__celulas"
              data-evo-cols="5"
              role="group"
              [attr.aria-label]="mensagens.yearsLabel"
            >
              @for (a of anos(); track a) {
                <button
                  type="button"
                  class="evo-date-picker__celula"
                  [attr.data-evo-selected]="anoSeleccionado(a) ? '' : null"
                  [attr.tabindex]="a === mes().y ? 0 : -1"
                  (click)="escolherAno(a)"
                >
                  {{ a }}
                </button>
              }
            </div>
          }
        }

        <div class="evo-date-picker__footer">
          <button
            evoButton
            variant="ghost"
            size="sm"
            type="button"
            [disabled]="bloqueado(hoje())"
            (click)="escolherDia(hoje())"
          >
            {{ mensagens.today }}
          </button>
          <button evoButton variant="ghost" size="sm" type="button" (click)="limparValor()">
            {{ mensagens.clear }}
          </button>
        </div>
      </div>
    </ng-template>
  `,
  styleUrl: './date-picker.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-date-picker',
    '[attr.data-evo-size]': 'size()',
    '[attr.data-evo-open]': 'aberto() ? "" : null',
    '(focusout)': 'aoPerderFoco($event)',
  },
})
export class EvoDatePicker implements ControlValueAccessor, AfterViewInit {
  /** A data escolhida, em `AAAA-MM-DD`, ou `null`. Suporta `[(value)]`. */
  readonly value = model<string | null>(null);
  /** Painel aberto. Suporta `[(open)]`. */
  readonly open = model(false);

  /**
   * Como o texto se escreve e se mostra: `dd`, `MM` e `yyyy` por qualquer ordem, com
   * separadores livres. Define a máscara (`dd/MM/yyyy` → `00/00/0000`).
   */
  readonly format = input('dd/MM/yyyy');
  /** Data mínima (`AAAA-MM-DD`), inclusive. */
  readonly min = input<string | null>(null);
  /** Data máxima (`AAAA-MM-DD`), inclusive. */
  readonly max = input<string | null>(null);
  /** Datas bloqueadas: recebe `AAAA-MM-DD` e devolve `true` se não se pode escolher. */
  readonly isDateDisabled = input<((iso: string) => boolean) | null>(null);
  /** Primeiro dia da semana, 0 (domingo) a 6 (sábado). Por omissão o do locale (ou segunda). */
  readonly firstDayOfWeek = input<number | null>(null);
  /** Coluna com o número da semana (ISO, pela quinta-feira de cada linha). */
  readonly weekNumbers = input(false, { transform: booleanAttribute });
  /** Locale dos nomes (`Intl`). Por omissão, o das mensagens (`pt`). */
  readonly locale = input('');

  readonly label = input('');
  readonly hideLabel = input(false, { transform: booleanAttribute });
  readonly hint = input('');
  /** Por omissão o formato em letras: `dd/mm/aaaa`. */
  readonly placeholder = input('');
  readonly size = input<EvoSize>('md');
  readonly optional = input(false, { transform: booleanAttribute });
  readonly required = input<boolean | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v === undefined ? undefined : booleanAttribute(v)),
  });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly readonly = input(false, { transform: booleanAttribute });
  /** Botão × para apagar a data. */
  readonly clearable = input(false, { transform: booleanAttribute });
  /** Erro manual: sobrepõe o do controlo. */
  readonly error = input<string | null>(null);

  protected readonly mensagens = inject(EVO_DATE_PICKER_MESSAGES);
  protected readonly posicoes = POSICOES;
  protected readonly meses = Array.from({ length: 12 }, (_, i) => i + 1);
  protected readonly painelId = `evo-date-picker-${proximoId++}-painel`;

  private readonly ngControl = inject(NgControl, { self: true, optional: true });
  private readonly anfitriao = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  /** O estado do controlo não é um signal: isto muda a cada evento dele. */
  private readonly versaoControlo = signal(0);
  private readonly desactivadoPeloForm = signal(false);
  protected readonly inactivo = computed(() => this.disabled() || this.desactivadoPeloForm());
  private readonly tocado = signal(false);

  /** O último valor que este componente emitiu: o texto não se re-deriva dele. */
  private ultimoEmitido: string | null | undefined = undefined;

  protected readonly localeEfectivo = computed(() => this.locale() || this.mensagens.locale);
  protected readonly mascara = computed(() => dateFormatToMask(this.format()));
  private readonly minimo = computed(() => parseIsoDate(this.min()));
  private readonly maximo = computed(() => parseIsoDate(this.max()));
  private readonly primeiroDia = computed(() => {
    const f = this.firstDayOfWeek();
    return f !== null && f >= 0 && f <= 6 ? Math.trunc(f) : localeFirstDay(this.localeEfectivo());
  });

  protected readonly placeholderEfectivo = computed(() => {
    if (this.placeholder()) return this.placeholder();
    return parseDateFormat(this.format())
      .map((t) =>
        'literal' in t
          ? t.literal
          : t.token === 'dd'
            ? this.mensagens.placeholderDay
            : t.token === 'MM'
              ? this.mensagens.placeholderMonth
              : this.mensagens.placeholderYear,
      )
      .join('');
  });

  protected readonly obrigatorio = computed(() => {
    const forcado = this.required();
    if (forcado !== undefined) return forcado;
    this.versaoControlo();
    return !!this.ngControl?.control?.hasValidator(Validators.required);
  });

  /** O texto da caixa. Só se re-deriva do valor quando ele muda de fora (não da própria emissão). */
  protected readonly texto = linkedSignal<string | null, string>({
    source: this.value,
    computation: (valor, anterior) => {
      if (anterior && valor === this.ultimoEmitido) return anterior.value;
      this.ultimoEmitido = undefined;
      return this.mostrar(valor);
    },
  });

  /** O erro do que está escrito (texto a meio, impossível, fora de limites), ou `null`. */
  private readonly erroDoTexto = signal<ErroData | null>(null);

  protected readonly aberto = computed(() => this.open());
  protected readonly lado = signal<'top' | 'bottom'>('bottom');
  protected readonly origem = signal<HTMLElement>(this.anfitriao);

  // ------------------------------------------------------------ painel

  protected readonly vista = signal<Vista>('dia');
  /** O mês (ou ano) que o painel mostra. */
  protected readonly mes = signal<{ y: number; m: number }>({ y: 2000, m: 1 });
  /** O dia com o foco do teclado (o único com `tabindex=0`). */
  private readonly foco = signal<EvoDateParts>(evoDate(2000, 1, 1));
  /** O dia pretendido ao saltar de mês: 31 → 28 → 31. */
  private diaPretendido = 1;
  /** "Hoje", lido ao abrir (e não ao construir: evita diferenças servidor/cliente). */
  protected readonly hoje = signal<EvoDateParts>(evoDate(2000, 1, 1));

  private readonly seleccionado = computed(() => parseIsoDate(this.value()));
  protected readonly semanas = computed(() =>
    monthGrid(this.mes().y, this.mes().m, this.primeiroDia()),
  );
  protected readonly diasDaSemana = computed(() =>
    weekdayNames(this.localeEfectivo(), this.primeiroDia()),
  );
  protected readonly anos = computed(() => {
    const inicio = yearBlockStart(this.mes().y);
    return Array.from({ length: 20 }, (_, i) => inicio + i);
  });

  protected readonly rotulo = computed(() => {
    const { y, m } = this.mes();
    if (this.vista() === 'dia') return monthYearLabel(this.localeEfectivo(), y, m);
    if (this.vista() === 'mes') return String(y);
    const inicio = yearBlockStart(y);
    return `${inicio}–${inicio + 19}`;
  });
  protected readonly rotuloDoRotulo = computed(() =>
    this.vista() === 'dia'
      ? `${this.rotulo()}. ${this.mensagens.chooseMonth}`
      : this.vista() === 'mes'
        ? `${this.rotulo()}. ${this.mensagens.chooseYear}`
        : this.rotulo(),
  );
  protected readonly rotuloAnterior = computed(() =>
    this.vista() === 'dia'
      ? this.mensagens.previousMonth
      : this.vista() === 'mes'
        ? this.mensagens.previousYear
        : this.mensagens.previousYears,
  );
  protected readonly rotuloSeguinte = computed(() =>
    this.vista() === 'dia'
      ? this.mensagens.nextMonth
      : this.vista() === 'mes'
        ? this.mensagens.nextYear
        : this.mensagens.nextYears,
  );

  // -------------------------------------------------------- erro / forms

  private readonly erroDoValor = computed<ErroData | null>(() => {
    const d = this.seleccionado();
    return d ? this.verificarLimites(d) : null;
  });

  protected readonly mensagemErro = computed<string | null>(() => {
    const manual = this.error();
    this.versaoControlo();
    if (manual) return manual;
    const controlo = this.ngControl?.control ?? null;
    if (!(controlo ? controlo.touched : this.tocado())) return null;

    let chave: string;
    let detalhe: unknown;
    if (controlo) {
      if (!controlo.errors) return null;
      // Com texto escrito, o erro da data diz mais do que o "obrigatório" que vem com ele.
      const erros = Object.entries(controlo.errors);
      [chave, detalhe] = erros.find(([k]) => k.startsWith('evoDate')) ?? erros[0];
    } else {
      const erro = this.erroDoTexto() ?? this.erroDoValor();
      if (!erro) return null;
      ({ chave, detalhe } = erro);
    }
    if (typeof detalhe === 'string' && detalhe.trim()) return detalhe;
    const mensagem = this.mensagens.errors[chave];
    if (mensagem === undefined) return this.mensagens.fallbackError;
    return typeof mensagem === 'function' ? mensagem(detalhe) : mensagem;
  });

  private aoMudarForm: (valor: string | null) => void = () => {};
  private aoTocarForm: () => void = () => {};
  private validador: ValidatorFn | null = null;

  constructor() {
    if (this.ngControl) this.ngControl.valueAccessor = this;
    afterNextRender(() => {
      // O painel liga-se à caixa (e não ao host, que inclui a etiqueta e a ajuda).
      const caixa = this.anfitriao.querySelector<HTMLElement>('.evo-text-field__box');
      if (caixa) this.origem.set(caixa);
    });
  }

  ngAfterViewInit(): void {
    const controlo = this.ngControl?.control;
    if (!controlo) return;
    // Os erros da data entram no controlo (`evoDate…`), em vez de se perderem num `null` mudo.
    this.validador = (): ValidationErrors | null => {
      const erro = this.erroDoTexto() ?? this.erroDoValor();
      return erro ? { [erro.chave]: erro.detalhe } : null;
    };
    controlo.addValidators(this.validador);
    controlo.updateValueAndValidity({ emitEvent: false });
    controlo.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.versaoControlo.update((v) => v + 1));
    this.versaoControlo.update((v) => v + 1);
    this.destroyRef.onDestroy(() => {
      if (this.validador) controlo.removeValidators(this.validador);
    });
  }

  // ------------------------------------------------------------- texto

  private mostrar(valor: string | null): string {
    const d = parseIsoDate(valor);
    return d ? formatDate(d, this.format()) : '';
  }

  /** Cada alteração do texto (já mascarado). */
  protected aoEscrever(texto: string): void {
    this.texto.set(texto);
    const { data, erro } = this.analisar(texto);
    this.erroDoTexto.set(erro);
    const iso = data && !erro ? toIsoDate(data) : null;
    this.ultimoEmitido = iso;
    if (iso !== this.value()) this.value.set(iso);
    this.aoMudarForm(iso);
    if (data) {
      this.mes.set({ y: data.y, m: data.m });
      this.foco.set(data);
      this.diaPretendido = data.d;
    }
  }

  private analisar(texto: string): { data: EvoDateParts | null; erro: ErroData | null } {
    if (texto === '') return { data: null, erro: null };
    if (texto.length < evoMaskLength(this.mascara())) {
      return { data: null, erro: { chave: 'evoDateIncomplete', detalhe: true } };
    }
    const data = parseDateText(texto, this.format());
    if (!data) return { data: null, erro: { chave: 'evoDate', detalhe: true } };
    return { data, erro: this.verificarLimites(data) };
  }

  private verificarLimites(d: EvoDateParts): ErroData | null {
    const min = this.minimo();
    const max = this.maximo();
    if (min && compareDates(d, min) < 0) {
      return { chave: 'evoDateMin', detalhe: { min: formatDate(min, this.format()) } };
    }
    if (max && compareDates(d, max) > 0) {
      return { chave: 'evoDateMax', detalhe: { max: formatDate(max, this.format()) } };
    }
    if (this.isDateDisabled()?.(toIsoDate(d))) return { chave: 'evoDateDisabled', detalhe: true };
    return null;
  }

  protected bloqueado(d: EvoDateParts): boolean {
    return this.verificarLimites(d) !== null;
  }

  // ----------------------------------------------------------- abrir/fechar

  /** Abre o painel no mês do valor (ou de hoje). `focarDia` leva-lhe o foco do teclado. */
  protected abrir(focarDia = false): void {
    if (this.inactivo() || this.readonly()) return;
    const agora = new Date();
    const hoje = evoDate(agora.getFullYear(), agora.getMonth() + 1, agora.getDate());
    this.hoje.set(hoje);
    const base = this.seleccionado() ?? hoje;
    this.mes.set({ y: base.y, m: base.m });
    this.foco.set(base);
    this.diaPretendido = base.d;
    this.vista.set('dia');
    this.open.set(true);
    if (focarDia) this.focarDepois('.evo-date-picker__dia[tabindex="0"]');
  }

  protected fechar(devolverFoco = true): void {
    if (!this.open()) return;
    this.open.set(false);
    if (devolverFoco) this.campo()?.focus();
  }

  protected alternar(): void {
    if (this.open()) this.fechar(false);
    else this.abrir(true);
  }

  private campo(): HTMLInputElement | null {
    return this.anfitriao.querySelector<HTMLInputElement>('input.evo-text-field__control');
  }

  private focarDepois(seletor: string): void {
    afterNextRender(
      () => document.getElementById(this.painelId)?.querySelector<HTMLElement>(seletor)?.focus(),
      { injector: this.injector },
    );
  }

  protected aoClicarCampo(evento: MouseEvent): void {
    const alvo = evento.target as HTMLElement;
    // Só a caixa de texto abre: os botões (limpar, calendário) tratam do seu clique.
    if (!alvo.closest('.evo-text-field__box') || alvo.closest('button')) return;
    if (!this.open()) this.abrir(false);
  }

  protected aoTeclarCampo(evento: KeyboardEvent): void {
    if ((evento.target as HTMLElement).tagName !== 'INPUT') return;
    if (evento.key === 'Enter') {
      // Neste campo o Enter confirma o que está escrito; não submete o formulário.
      evento.preventDefault();
      if (this.open()) this.fechar(false);
      return;
    }
    if (evento.key === 'ArrowDown' && !evento.ctrlKey && !evento.shiftKey) {
      evento.preventDefault();
      if (!this.open()) this.abrir(true);
      else
        this.focarDepois(
          '.evo-date-picker__dia[tabindex="0"], .evo-date-picker__celula[tabindex="0"]',
        );
    } else if (evento.key === 'ArrowUp' && evento.altKey && this.open()) {
      evento.preventDefault();
      this.fechar(false);
    }
  }

  /** O CDK só entrega o teclado ao overlay do topo: o Escape não fecha o modal que está por baixo. */
  protected aoTeclarOverlay(evento: KeyboardEvent): void {
    if (evento.key === 'Escape' && !hasModifierKey(evento)) {
      evento.preventDefault();
      this.fechar(true);
    }
  }

  protected aoClicarFora(evento: MouseEvent): void {
    if (this.anfitriao.contains(evento.target as Node)) return;
    this.fechar(false);
  }

  protected aoPosicionar(evento: ConnectedOverlayPositionChange): void {
    this.lado.set(evento.connectionPair.originY === 'top' ? 'top' : 'bottom');
  }

  /** O overlay soltou-se por si (e não porque o painel fechou aqui). */
  protected aoSoltar(): void {
    if (this.open()) this.open.set(false);
  }

  /** O foco saiu do campo e do painel: marca `touched` e fecha. */
  protected aoPerderFoco(evento: FocusEvent): void {
    const para = evento.relatedTarget as Node | null;
    if (para) {
      if (!this.dentro(para)) this.sairDoCampo();
      return;
    }
    // Sem destino. Trocar de vista (mês → dia, ano → mês) destrói o botão que tinha o foco, e o
    // Chrome dispara um `focusout` sem destino **antes** de o tirar do DOM (o alvo ainda está
    // ligado). Isso não é o foco a sair — e fechar aqui impedia escolher o mês ou o ano. Vê-se
    // depois: um botão que desapareceu foi destruído; um que continua e deixou o foco fora, saiu.
    const alvo = evento.target as Node;
    const temporizador = setTimeout(() => {
      if (alvo.isConnected && !this.dentro(document.activeElement)) this.sairDoCampo();
    });
    this.destroyRef.onDestroy(() => clearTimeout(temporizador));
  }

  /** `true` se `no` está no campo ou no painel. */
  private dentro(no: Node | null): boolean {
    return (
      !!no &&
      (this.anfitriao.contains(no) || !!document.getElementById(this.painelId)?.contains(no))
    );
  }

  private sairDoCampo(): void {
    this.tocado.set(true);
    this.aoTocarForm();
    this.fechar(false);
  }

  // ---------------------------------------------------------- escolher

  private aplicar(d: EvoDateParts | null): void {
    const iso = d ? toIsoDate(d) : null;
    this.erroDoTexto.set(null);
    this.texto.set(d ? formatDate(d, this.format()) : '');
    this.ultimoEmitido = iso;
    this.value.set(iso);
    this.aoMudarForm(iso);
  }

  protected escolherDia(d: EvoDateParts): void {
    if (this.bloqueado(d)) return;
    this.aplicar(d);
    this.fechar(true);
  }

  protected limparValor(): void {
    this.aplicar(null);
    this.fechar(true);
  }

  protected escolherMes(m: number): void {
    const { y } = this.mes();
    this.mes.set({ y, m });
    this.foco.set(evoDate(y, m, Math.min(this.diaPretendido, daysInMonth(y, m))));
    this.vista.set('dia');
    this.focarDepois('.evo-date-picker__dia[tabindex="0"]');
  }

  protected escolherAno(y: number): void {
    this.mes.set({ y, m: this.mes().m });
    this.vista.set('mes');
    this.focarDepois('.evo-date-picker__celula[tabindex="0"]');
  }

  // -------------------------------------------------------- navegação

  protected subirVista(): void {
    if (this.vista() === 'dia') this.vista.set('mes');
    else if (this.vista() === 'mes') this.vista.set('ano');
    else return;
    this.focarDepois('.evo-date-picker__celula[tabindex="0"]');
  }

  /** Os botões `<` e `>`: o mês (ou ano, ou 20 anos) visível, com o foco do dia a acompanhar. */
  protected navegar(passo: -1 | 1): void {
    const { y, m } = this.mes();
    if (this.vista() === 'dia') {
      const f = addMonths(this.foco(), passo, this.diaPretendido);
      this.foco.set(f);
      this.mes.set({ y: f.y, m: f.m });
    } else if (this.vista() === 'mes') {
      this.mes.set({ y: y + passo, m });
    } else {
      this.mes.set({ y: y + passo * 20, m });
    }
  }

  protected aoTeclarPainel(evento: KeyboardEvent): void {
    const alvo = evento.target as HTMLElement;
    if (alvo.classList.contains('evo-date-picker__dia')) this.teclarDia(evento);
    else if (alvo.classList.contains('evo-date-picker__celula')) this.teclarCelula(evento);
  }

  private teclarDia(evento: KeyboardEvent): void {
    const f = this.foco();
    const ctrl = evento.ctrlKey || evento.metaKey;
    let destino: EvoDateParts | null = null;
    let novoPretendido = true;
    switch (evento.key) {
      case 'ArrowLeft':
        destino = addDays(f, -1);
        break;
      case 'ArrowRight':
        destino = addDays(f, 1);
        break;
      case 'ArrowUp':
        destino = addDays(f, -7);
        break;
      case 'ArrowDown':
        destino = addDays(f, 7);
        break;
      case 'Home':
        destino = addDays(f, -((dayOfWeek(f) - this.primeiroDia() + 7) % 7));
        break;
      case 'End':
        destino = addDays(f, 6 - ((dayOfWeek(f) - this.primeiroDia() + 7) % 7));
        break;
      case 'PageUp':
      case 'PageDown': {
        const sentido = evento.key === 'PageUp' ? -1 : 1;
        destino = addMonths(f, ctrl ? sentido * 12 : sentido, this.diaPretendido);
        novoPretendido = false;
        break;
      }
      case 'Enter':
      case ' ':
        // Pelo estado, e não pelo botão com o foco: teclas seguidas chegam antes de o foco
        // acompanhar a seta (o foco só se move depois de a vista desenhar).
        evento.preventDefault();
        this.escolherDia(f);
        return;
      default:
        return;
    }
    evento.preventDefault();
    if (novoPretendido) this.diaPretendido = destino.d;
    this.foco.set(destino);
    this.mes.set({ y: destino.y, m: destino.m });
    this.focarDepois('.evo-date-picker__dia[tabindex="0"]');
  }

  /** Vista de meses (3 colunas) e de anos (5 colunas): setas, Home/End e PageUp/PageDown. */
  private teclarCelula(evento: KeyboardEvent): void {
    const emAnos = this.vista() === 'ano';
    const colunas = emAnos ? 5 : 3;
    const actual = emAnos ? this.mes().y : this.mes().m;
    const inicio = emAnos ? yearBlockStart(this.mes().y) : 1;
    const fim = emAnos ? inicio + 19 : 12;
    let destino = actual;
    switch (evento.key) {
      case 'ArrowLeft':
        destino = actual - 1;
        break;
      case 'ArrowRight':
        destino = actual + 1;
        break;
      case 'ArrowUp':
        destino = actual - colunas;
        break;
      case 'ArrowDown':
        destino = actual + colunas;
        break;
      case 'Home':
        destino = inicio;
        break;
      case 'End':
        destino = fim;
        break;
      case 'PageUp':
        destino = actual - (emAnos ? 20 : 12);
        break;
      case 'PageDown':
        destino = actual + (emAnos ? 20 : 12);
        break;
      case 'Enter':
      case ' ':
        // Pelo estado (a célula em foco), como nos dias.
        evento.preventDefault();
        if (emAnos) this.escolherAno(actual);
        else this.escolherMes(actual);
        return;
      default:
        return;
    }
    evento.preventDefault();
    if (emAnos) {
      this.mes.set({ y: Math.max(1, Math.min(9999, destino)), m: this.mes().m });
    } else if (destino >= 1 && destino <= 12) {
      this.mes.set({ y: this.mes().y, m: destino });
    } else if (evento.key === 'PageUp' || evento.key === 'PageDown') {
      this.mes.set({ y: this.mes().y + (evento.key === 'PageUp' ? -1 : 1), m: actual });
    } else {
      return;
    }
    this.focarDepois('.evo-date-picker__celula[tabindex="0"]');
  }

  // ---------------------------------------------------------- vistas

  protected iso(d: EvoDateParts): string {
    return toIsoDate(d);
  }

  protected ehSeleccionado(d: EvoDateParts): boolean {
    return sameDate(d, this.seleccionado());
  }

  protected ehHoje(d: EvoDateParts): boolean {
    return sameDate(d, this.hoje());
  }

  protected ehFoco(d: EvoDateParts): boolean {
    return sameDate(d, this.foco());
  }

  protected mesSeleccionado(m: number): boolean {
    const s = this.seleccionado();
    return !!s && s.y === this.mes().y && s.m === m;
  }

  protected anoSeleccionado(y: number): boolean {
    return this.seleccionado()?.y === y;
  }

  protected nomeDoMes(m: number): string {
    return monthName(this.localeEfectivo(), m);
  }

  protected rotuloDia(d: EvoDateParts): string {
    return fullDateLabel(this.localeEfectivo(), d);
  }

  /** A semana ISO da quinta-feira da linha (o número de uma linha que começa em domingo, por exemplo). */
  protected numeroDaSemana(linha: readonly { date: EvoDateParts }[]): number {
    const quinta = linha.find((c) => dayOfWeek(c.date) === 4) ?? linha[0];
    return isoWeek(quinta.date);
  }

  // ------------------------------------------------- ControlValueAccessor

  writeValue(valor: unknown): void {
    const d = typeof valor === 'string' ? parseIsoDate(valor) : null;
    const iso = d ? toIsoDate(d) : null;
    this.ultimoEmitido = undefined;
    this.erroDoTexto.set(null);
    this.value.set(iso);
    // Um `reset()` para o mesmo valor não mexe no `value`, mas apaga o texto escrito.
    this.texto.set(this.mostrar(iso));
  }

  registerOnChange(fn: (valor: string | null) => void): void {
    this.aoMudarForm = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.aoTocarForm = fn;
  }

  setDisabledState(desactivado: boolean): void {
    this.desactivadoPeloForm.set(desactivado);
    if (desactivado) this.open.set(false);
  }
}
