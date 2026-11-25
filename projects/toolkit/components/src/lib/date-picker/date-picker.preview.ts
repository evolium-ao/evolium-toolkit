import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { EvoDatePicker } from './evo-date-picker';

/**
 * Pré-visualização para o Theme Studio, desenhada num iframe.
 *
 * O primeiro campo tem o painel já aberto (num mês fixo), para se ver cada token sem
 * fazer nada; os outros mostram o campo vazio, com valor, com erro e desactivado.
 */
@Component({
  selector: 'evo-date-picker-preview',
  imports: [EvoDatePicker],
  template: `
    <div class="pv__stack" style="min-block-size: 25rem">
      <evo-date-picker
        label="Com o painel aberto"
        [size]="size() ?? 'md'"
        [(value)]="aberto"
        [open]="true"
        weekNumbers
        [min]="'2026-11-05'"
        [max]="'2026-11-25'"
      />
      <evo-date-picker label="Vazio" [size]="size() ?? 'md'" clearable />
      <evo-date-picker label="Com erro" [size]="size() ?? 'md'" error="Data inválida." />
      <evo-date-picker label="Desactivado" [size]="size() ?? 'md'" disabled value="2026-03-28" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvoDatePickerPreview {
  readonly size = input<string | null>(null);
  protected readonly aberto = signal<string | null>('2026-11-18');
}
