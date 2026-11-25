import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EvoRadio, EvoRadioGroup } from './evo-radio';

/**
 * Pré-visualização para o Theme Studio, desenhada num iframe.
 *
 * Mostra os estados lado a lado: escolhido, não escolhido, desactivado,
 * com ajuda, na horizontal e em cartões.
 */
@Component({
  selector: 'evo-radio-preview',
  imports: [EvoRadio, EvoRadioGroup],
  template: `
    <div class="pv__stack">
      <evo-radio-group [value]="2" [size]="size() ?? 'md'" label="Plano">
        <evo-radio [value]="1">Mensal</evo-radio>
        <evo-radio [value]="2" hint="Poupa 15%">Anual</evo-radio>
        <evo-radio [value]="3" disabled>Vitalício (indisponível)</evo-radio>
      </evo-radio-group>

      <evo-radio-group
        [value]="'b'"
        [size]="size() ?? 'md'"
        orientation="horizontal"
        label="Na horizontal"
      >
        <evo-radio value="a">A</evo-radio>
        <evo-radio value="b">B</evo-radio>
        <evo-radio value="c">C</evo-radio>
      </evo-radio-group>

      <evo-radio-group [value]="'pro'" [size]="size() ?? 'md'" card label="Em cartões">
        <evo-radio value="free" hint="Para experimentar">Grátis</evo-radio>
        <evo-radio value="pro" hint="Para equipas">Pro</evo-radio>
      </evo-radio-group>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvoRadioPreview {
  readonly size = input<string | null>(null);
}
