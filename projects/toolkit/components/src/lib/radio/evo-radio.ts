import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  booleanAttribute,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NgControl, Validators } from '@angular/forms';
import { EVO_RADIO_MESSAGES } from './radio.messages';

export type EvoRadioSize = 'sm' | 'md' | 'lg' | (string & {});
export type EvoRadioOrientation = 'vertical' | 'horizontal';

/** Uma opção de `[options]` num `evo-radio-group`. */
export interface EvoRadioOption<V = unknown> {
  readonly value: V;
  readonly label: string;
  readonly hint?: string;
  readonly disabled?: boolean;
}

let proximoId = 0;

/**
 * Uma opção de um `evo-radio-group`. Por baixo é um `<input type="radio">`
 * nativo: as setas, a selecção e a paragem única do Tab vêm do navegador,
 * porque todos os radios do grupo partilham o mesmo `name`.
 *
 * O valor é de qualquer tipo — nunca passa por `input.value`, que é texto.
 *
 * ```html
 * <evo-radio-group [(value)]="plano" label="Plano">
 *   <evo-radio [value]="1">Mensal</evo-radio>
 *   <evo-radio [value]="12" hint="Poupa 15%">Anual</evo-radio>
 * </evo-radio-group>
 * ```
 *
 * Tem de estar dentro de um `evo-radio-group`. Aparência por `--evo-radio-*`.
 */
@Component({
  selector: 'evo-radio',
  template: `
    <label class="evo-radio__control">
      <span class="evo-radio__target">
        <input
          class="evo-radio__input"
          type="radio"
          [attr.name]="grupo?.nomeNativo() ?? null"
          [checked]="marcado()"
          [disabled]="inactivo()"
          [required]="grupo?.obrigatorio() ?? false"
          [attr.aria-label]="ariaLabel() || null"
          [attr.aria-describedby]="hint() ? hintId : null"
          (click)="aoClicar($event)"
          (change)="aoMudar()"
        />
        <span class="evo-radio__circle" aria-hidden="true">
          <span class="evo-radio__dot"></span>
        </span>
      </span>
      <span class="evo-radio__label"><ng-content />{{ label() }}</span>
    </label>
    @if (hint()) {
      <span class="evo-radio__hint" [id]="hintId">{{ hint() }}</span>
    }
  `,
  styleUrl: './radio.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-radio',
    '[attr.data-evo-size]': 'grupo?.size() ?? "md"',
    '[attr.data-evo-checked]': 'marcado() ? "" : null',
    '[attr.data-evo-disabled]': 'inactivo() ? "" : null',
    '[attr.data-evo-readonly]': 'grupo?.readonly() ? "" : null',
    '[attr.data-evo-card]': 'grupo?.card() ? "" : null',
  },
})
export class EvoRadio<V = unknown> {
  /** O valor que o grupo recebe ao escolher esta opção. Qualquer tipo. */
  readonly value = input.required<V>();
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Texto do rótulo, quando não se projecta conteúdo. */
  readonly label = input('');
  /** Texto de ajuda por baixo, ligado por `aria-describedby`. */
  readonly hint = input('');
  /** Nome acessível quando não há texto visível (ex.: só um ícone). */
  readonly ariaLabel = input('');

  protected readonly hintId = `evo-radio-${proximoId++}-hint`;
  protected readonly grupo = inject<EvoRadioGroup<V>>(EvoRadioGroup, { optional: true });

  protected readonly inactivo = computed(() => this.disabled() || !!this.grupo?.inactivo());
  protected readonly marcado = computed(() => !!this.grupo?.estaEscolhido(this.value()));

  /** Rato e teclado (as setas também disparam um `click`): só de leitura não muda. */
  protected aoClicar(evento: Event): void {
    if (this.grupo?.readonly() || this.inactivo()) evento.preventDefault();
  }

  protected aoMudar(): void {
    this.grupo?.escolher(this.value());
  }
}

/**
 * Grupo de escolha única. Funciona sozinho (`[(value)]`) ou num formulário
 * (`formControlName`/`[(ngModel)]`), com qualquer tipo de valor — números
 * chegam ao formulário como números.
 *
 * Tem `role="radiogroup"`, nomeado por `label`/`ariaLabel`/`ariaLabelledby`, e
 * mostra o erro do controlo sozinho depois de `touched`.
 *
 * ```html
 * <evo-radio-group formControlName="pagamento" label="Pagamento" orientation="horizontal"
 *   [options]="formas" />
 * ```
 */
@Component({
  selector: 'evo-radio-group',
  imports: [EvoRadio],
  template: `
    @if (label()) {
      <span class="evo-radio-group__label" [id]="labelId">{{ label() }}</span>
    }
    <div
      class="evo-radio-group__list"
      role="radiogroup"
      [attr.aria-label]="ariaLabel() || null"
      [attr.aria-labelledby]="ariaLabelledby() || (label() ? labelId : null)"
      [attr.aria-describedby]="descritoPor()"
      [attr.aria-invalid]="invalido() ? 'true' : null"
      [attr.aria-required]="obrigatorio() ? 'true' : null"
      [attr.aria-readonly]="readonly() ? 'true' : null"
      [attr.aria-orientation]="orientation()"
      (focusout)="aoSairDoGrupo($event)"
    >
      @for (opcao of options(); track $index) {
        <evo-radio [value]="opcao.value" [disabled]="!!opcao.disabled" [hint]="opcao.hint ?? ''">{{
          opcao.label
        }}</evo-radio>
      }
      <ng-content />
    </div>
    @if (mensagemErro(); as erro) {
      <span class="evo-radio-group__message evo-radio-group__message--error" [id]="mensagemId">{{
        erro
      }}</span>
    } @else if (hint()) {
      <span class="evo-radio-group__message" [id]="mensagemId">{{ hint() }}</span>
    }
  `,
  styleUrl: './radio-group.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-radio-group',
    '[attr.data-evo-orientation]': 'orientation()',
    '[attr.data-evo-size]': 'size()',
    '[attr.data-evo-disabled]': 'inactivo() ? "" : null',
    '[attr.data-evo-invalid]': 'invalido() ? "" : null',
    '[attr.data-evo-card]': 'card() ? "" : null',
  },
})
export class EvoRadioGroup<V = unknown> implements ControlValueAccessor, AfterViewInit {
  /** A opção escolhida (`null` = nenhuma). Suporta `[(value)]`. */
  readonly value = model<V | null>(null);
  /** Opções por dados; podem juntar-se a `<evo-radio>` projectados. */
  readonly options = input<readonly EvoRadioOption<V>[]>([]);
  /** Como se decide que dois valores são o mesmo (objectos com `id`, …). */
  readonly compareWith = input<(a: V, b: V) => boolean>(Object.is);
  readonly orientation = input<EvoRadioOrientation>('vertical');
  readonly size = input<EvoRadioSize>('md');
  /** Cada opção como um cartão: o cartão inteiro é a área de clique e de foco. */
  readonly card = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * Só de leitura: as opções continuam focáveis e anunciadas
   * (`aria-readonly`), mas não mudam.
   */
  readonly readonly = input(false, { transform: booleanAttribute });
  /** Sem valor, deduz-se de `Validators.required` no controlo. */
  readonly required = input<boolean | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v === undefined ? undefined : booleanAttribute(v)),
  });
  /** Força o estado inválido, à parte do controlo. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Erro manual: sobrepõe o do controlo. */
  readonly error = input<string | null>(null);
  readonly hint = input('');
  /** Título visível do grupo; é também o nome acessível. */
  readonly label = input('');
  /** Nome acessível quando não há `label` visível. */
  readonly ariaLabel = input('');
  readonly ariaLabelledby = input('');
  /** `name` partilhado pelos radios. Por omissão é único por grupo. */
  readonly name = input('');

  private readonly id = `evo-radio-group-${proximoId++}`;
  protected readonly labelId = `${this.id}-label`;
  protected readonly mensagemId = `${this.id}-mensagem`;
  protected readonly mensagens = inject(EVO_RADIO_MESSAGES);

  /**
   * O `name` que os radios usam. Tem de ser único por instância: fora de um
   * `<form>`, dois grupos com o mesmo `name` ficariam ligados entre si.
   */
  readonly nomeNativo = computed(() => this.name() || this.id);

  private readonly ngControl = inject(NgControl, { self: true, optional: true });
  private readonly destroyRef = inject(DestroyRef);

  /** O estado do controlo não é um signal: isto muda a cada evento dele. */
  private readonly versaoControlo = signal(0);
  private readonly desactivadoPeloForm = signal(false);

  readonly inactivo = computed(() => this.disabled() || this.desactivadoPeloForm());

  readonly obrigatorio = computed(() => {
    const forcado = this.required();
    if (forcado !== undefined) return forcado;
    this.versaoControlo();
    return !!this.ngControl?.control?.hasValidator(Validators.required);
  });

  protected readonly mensagemErro = computed<string | null>(() => {
    const manual = this.error();
    this.versaoControlo();
    if (manual) return manual;
    const controlo = this.ngControl?.control ?? null;
    if (!controlo?.touched || !controlo.errors) return null;

    const [chave, detalhe] = Object.entries(controlo.errors)[0];
    if (typeof detalhe === 'string' && detalhe.trim()) return detalhe;

    const mensagem = this.mensagens.errors[chave];
    if (mensagem === undefined) return this.mensagens.fallbackError;
    return typeof mensagem === 'function' ? mensagem(detalhe) : mensagem;
  });

  protected readonly invalido = computed(() => this.invalid() || !!this.mensagemErro());

  protected readonly descritoPor = computed(() =>
    this.mensagemErro() || this.hint() ? this.mensagemId : null,
  );

  private aoMudarForm: (valor: V | null) => void = () => {};
  private aoTocarForm: () => void = () => {};

  constructor() {
    if (this.ngControl) this.ngControl.valueAccessor = this;
  }

  ngAfterViewInit(): void {
    const controlo = this.ngControl?.control;
    if (!controlo) return;
    controlo.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.versaoControlo.update((v) => v + 1));
    this.versaoControlo.update((v) => v + 1);
  }

  /** `true` se `valor` é a opção escolhida. */
  estaEscolhido(valor: V): boolean {
    const escolhido = this.value();
    return escolhido !== null && escolhido !== undefined && this.compareWith()(valor, escolhido);
  }

  escolher(valor: V): void {
    if (this.inactivo() || this.readonly()) return;
    this.value.set(valor);
    this.aoMudarForm(valor);
  }

  /** `touched` só quando o foco sai do grupo, não ao passar de um radio para outro. */
  protected aoSairDoGrupo(evento: FocusEvent): void {
    const lista = evento.currentTarget as HTMLElement;
    if (!lista.contains(evento.relatedTarget as Node | null)) this.aoTocarForm();
  }

  // ------------------------------------------------- ControlValueAccessor

  writeValue(valor: V | null): void {
    this.value.set(valor ?? null);
  }

  registerOnChange(fn: (valor: V | null) => void): void {
    this.aoMudarForm = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.aoTocarForm = fn;
  }

  setDisabledState(desactivado: boolean): void {
    this.desactivadoPeloForm.set(desactivado);
  }
}
