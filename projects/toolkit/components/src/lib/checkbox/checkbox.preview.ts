import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EvoCheckbox } from './evo-checkbox';

/**
 * Pré-visualização para o Theme Studio, desenhada num iframe.
 *
 * Mostrar os estados lado a lado é deliberado: é assim que se vê logo se um
 * override partiu o disabled, o indeterminado ou o foco.
 */
@Component({
  selector: 'evo-checkbox-preview',
  imports: [EvoCheckbox],
  template: `
    <div class="pv__stack">
      <evo-checkbox [size]="size() ?? 'md'">Desmarcada</evo-checkbox>
      <evo-checkbox [size]="size() ?? 'md'" [checked]="true">Marcada</evo-checkbox>
      <evo-checkbox [size]="size() ?? 'md'" [indeterminate]="true">Indeterminada</evo-checkbox>
      <evo-checkbox [size]="size() ?? 'md'" disabled>Desactivada</evo-checkbox>
      <evo-checkbox [size]="size() ?? 'md'" disabled [checked]="true"
        >Desactivada e marcada</evo-checkbox
      >
      <evo-checkbox [size]="size() ?? 'md'" invalid hint="Com erro ou ajuda por baixo."
        >Inválida</evo-checkbox
      >
      <evo-checkbox [size]="size() ?? 'md'" readonly [checked]="true">Só de leitura</evo-checkbox>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvoCheckboxPreview {
  readonly size = input<string | null>(null);
}
