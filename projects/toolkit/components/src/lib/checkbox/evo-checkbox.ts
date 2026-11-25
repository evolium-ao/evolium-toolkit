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
import { EVO_CHECKBOX_MESSAGES } from './checkbox.messages';

export type EvoCheckboxSize = 'sm' | 'md' | 'lg' | (string & {});

let proximoId = 0;

/**
 * Caixa de verificação: marca ou desmarca uma opção, com o estado
 * "indeterminado" para um pai que resume vários filhos.
 *
 * Por baixo é um `<input type="checkbox">` nativo — o clique no rótulo, o
 * Espaço, o foco e a validação nativa vêm do navegador. Funciona sozinha, com
 * `[(checked)]`, ou num formulário (`formControlName`/`[(ngModel)]`, valor
 * `boolean`), e mostra o erro do controlo sozinha depois de `touched`.
 *
 * ```html
 * <evo-checkbox [(checked)]="aceito">Aceito os termos</evo-checkbox>
 * <evo-checkbox formControlName="termos" hint="Pode mudar isto mais tarde.">Termos</evo-checkbox>
 * <evo-checkbox [checked]="todas()" [(indeterminate)]="algumas" (checkedChange)="marcarTodas($event)">
 *   Seleccionar tudo
 * </evo-checkbox>
 * ```
 *
 * Aparência por tokens `--evo-checkbox-*`. Ver README.md desta pasta.
 */
@Component({
  selector: 'evo-checkbox',
  template: `
    <label class="evo-checkbox__control">
      <span class="evo-checkbox__target">
        <input
          class="evo-checkbox__input"
          type="checkbox"
          [id]="id"
          [checked]="checked()"
          [indeterminate]="indeterminate()"
          [disabled]="inactivo()"
          [required]="obrigatorio()"
          [attr.name]="name() || null"
          [attr.value]="value()"
          [attr.aria-label]="ariaLabel() || null"
          [attr.aria-labelledby]="ariaLabelledby() || null"
          [attr.aria-describedby]="descritoPor()"
          [attr.aria-invalid]="invalido() ? 'true' : null"
          [attr.aria-readonly]="readonly() ? 'true' : null"
          (click)="aoClicar($event)"
          (change)="aoMudar($event)"
          (blur)="aoSair()"
        />
        <span class="evo-checkbox__box" aria-hidden="true">
          <span class="evo-checkbox__mark evo-checkbox__mark--unchecked">
            <ng-content select="[slot=unchecked-icon]" />
          </span>
          <span class="evo-checkbox__mark evo-checkbox__mark--checked">
            <ng-content select="[slot=checked-icon]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </ng-content>
          </span>
          <span class="evo-checkbox__mark evo-checkbox__mark--indeterminate">
            <ng-content select="[slot=indeterminate-icon]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
                stroke-linecap="round"
              >
                <path d="M6 12h12" />
              </svg>
            </ng-content>
          </span>
        </span>
      </span>
      <span class="evo-checkbox__label"><ng-content />{{ label() }}</span>
    </label>
    @if (mensagemErro(); as erro) {
      <span class="evo-checkbox__message evo-checkbox__message--error" [id]="mensagemId">{{
        erro
      }}</span>
    } @else if (hint()) {
      <span class="evo-checkbox__message" [id]="mensagemId">{{ hint() }}</span>
    }
  `,
  styleUrl: './checkbox.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-checkbox',
    '[attr.data-evo-size]': 'size()',
    '[attr.data-evo-checked]': 'checked() && !indeterminate() ? "" : null',
    '[attr.data-evo-indeterminate]': 'indeterminate() ? "" : null',
    '[attr.data-evo-disabled]': 'inactivo() ? "" : null',
    '[attr.data-evo-readonly]': 'readonly() ? "" : null',
    '[attr.data-evo-invalid]': 'invalido() ? "" : null',
  },
})
export class EvoCheckbox implements ControlValueAccessor, AfterViewInit {
  /** Estado da caixa. Suporta `[(checked)]`. */
  readonly checked = model(false);
  /**
   * Estado indeterminado (um traço em vez da marca). Suporta `[(indeterminate)]`.
   * Um clique do utilizador limpa-o. Põe também a propriedade nativa
   * `indeterminate` do `<input>`, que é o que o navegador anuncia como "misto".
   */
  readonly indeterminate = model(false);
  readonly disabled = input(false, { transform: booleanAttribute });
  /**
   * Só de leitura: continua focável e anunciada (`aria-readonly`), mas não
   * muda. Um `<input type="checkbox">` nativo ignora `readonly`, por isso o
   * clique e o Espaço são travados aqui.
   */
  readonly readonly = input(false, { transform: booleanAttribute });
  /** Sem valor, deduz-se de `Validators.required`/`requiredTrue` no controlo. */
  readonly required = input<boolean | undefined, unknown>(undefined, {
    transform: (v: unknown) => (v === undefined ? undefined : booleanAttribute(v)),
  });
  /** Força o estado inválido (a borda e o `aria-invalid`), à parte do controlo. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Erro manual: sobrepõe o do controlo. */
  readonly error = input<string | null>(null);
  readonly hint = input('');
  /** Texto do rótulo, quando não se projecta conteúdo. */
  readonly label = input('');
  readonly size = input<EvoCheckboxSize>('md');
  readonly name = input('');
  /** Valor nativo do `<input>` (o que um `<form>` clássico submeteria). */
  readonly value = input<string | null>(null);
  /**
   * Nome acessível quando não há texto visível. Com rótulo (projectado ou
   * `label`) não é preciso.
   */
  readonly ariaLabel = input('');
  readonly ariaLabelledby = input('');

  protected readonly id = `evo-checkbox-${proximoId++}`;
  protected readonly mensagemId = `${this.id}-mensagem`;
  protected readonly mensagens = inject(EVO_CHECKBOX_MESSAGES);

  private readonly ngControl = inject(NgControl, { self: true, optional: true });
  private readonly destroyRef = inject(DestroyRef);

  /** O estado do controlo não é um signal: isto muda a cada evento dele. */
  private readonly versaoControlo = signal(0);
  private readonly desactivadoPeloForm = signal(false);

  protected readonly inactivo = computed(() => this.disabled() || this.desactivadoPeloForm());

  protected readonly obrigatorio = computed(() => {
    const forcado = this.required();
    if (forcado !== undefined) return forcado;
    this.versaoControlo();
    const controlo = this.ngControl?.control;
    return (
      !!controlo &&
      (controlo.hasValidator(Validators.required) || controlo.hasValidator(Validators.requiredTrue))
    );
  });

  protected readonly mensagemErro = computed<string | null>(() => {
    const manual = this.error();
    this.versaoControlo();
    if (manual) return manual;
    const controlo = this.ngControl?.control ?? null;
    if (!controlo?.touched || !controlo.errors) return null;

    const [chave, detalhe] = Object.entries(controlo.errors)[0];
    // Um erro que já traz a mensagem (ex.: vindo da API) usa-se tal como vem.
    if (typeof detalhe === 'string' && detalhe.trim()) return detalhe;

    const mensagem = this.mensagens.errors[chave];
    if (mensagem === undefined) return this.mensagens.fallbackError;
    return typeof mensagem === 'function' ? mensagem(detalhe) : mensagem;
  });

  protected readonly invalido = computed(() => this.invalid() || !!this.mensagemErro());

  protected readonly descritoPor = computed(() =>
    this.mensagemErro() || this.hint() ? this.mensagemId : null,
  );

  private aoMudarForm: (valor: boolean) => void = () => {};
  private aoTocarForm: () => void = () => {};

  constructor() {
    if (this.ngControl) this.ngControl.valueAccessor = this;
  }

  /**
   * Só aqui o `ngControl.control` existe com `formControlName`: a directiva
   * cria-o no seu `ngOnChanges`, que corre depois do `ngOnInit` deste componente.
   */
  ngAfterViewInit(): void {
    const controlo = this.ngControl?.control;
    if (!controlo) return;
    controlo.events
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.versaoControlo.update((v) => v + 1));
    this.versaoControlo.update((v) => v + 1);
  }

  /** O Espaço dispara também um `click`: travar aqui cobre rato e teclado. */
  protected aoClicar(evento: Event): void {
    if (this.readonly() || this.inactivo()) evento.preventDefault();
  }

  protected aoMudar(evento: Event): void {
    const valor = (evento.target as HTMLInputElement).checked;
    // Um clique do utilizador resolve o "misto": o navegador já o limpou no `<input>`.
    if (this.indeterminate()) this.indeterminate.set(false);
    this.checked.set(valor);
    this.aoMudarForm(valor);
  }

  protected aoSair(): void {
    this.aoTocarForm();
  }

  // ------------------------------------------------- ControlValueAccessor

  writeValue(valor: unknown): void {
    this.checked.set(!!valor);
  }

  registerOnChange(fn: (valor: boolean) => void): void {
    this.aoMudarForm = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.aoTocarForm = fn;
  }

  setDisabledState(desactivado: boolean): void {
    this.desactivadoPeloForm.set(desactivado);
  }
}
