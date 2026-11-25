import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EvoTooltip, EvoTooltipPanel } from './evo-tooltip';

/**
 * Pré-visualização para o Theme Studio, desenhada num iframe.
 *
 * Um tooltip só existe com o rato ou o foco, por isso aqui os painéis estão
 * desenhados já abertos (o `evo-tooltip-panel` por si, sem overlay), com e sem
 * seta, para se ver cada token sem fazer nada. O botão no fim abre um a sério.
 */
@Component({
  selector: 'evo-tooltip-preview',
  imports: [EvoTooltipPanel, EvoTooltip],
  template: `
    <div class="pv__row">
      <evo-tooltip-panel
        painelId="pv-tip-1"
        texto="Guarda as alterações"
        [size]="size() ?? 'md'"
        placement="bottom"
      />
      <evo-tooltip-panel
        painelId="pv-tip-2"
        texto="Com seta, por cima do elemento"
        [size]="size() ?? 'md'"
        placement="top"
        [arrow]="true"
      />
      <evo-tooltip-panel
        painelId="pv-tip-3"
        texto="Um texto mais comprido, para ver onde a largura máxima o faz quebrar em duas ou mais linhas."
        [size]="size() ?? 'md'"
        placement="right-start"
        [arrow]="true"
      />
      <button
        type="button"
        evoTooltip="Passe o rato ou use Tab"
        [evoTooltipSize]="size() ?? 'md'"
        evoTooltipArrow
      >
        Passe o rato aqui
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvoTooltipPreview {
  readonly size = input<string | null>(null);
}
