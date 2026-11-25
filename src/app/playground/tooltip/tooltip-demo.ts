import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  EvoButton,
  EvoCard,
  EvoModal,
  EvoTooltip,
  EvoTooltipPlacement,
} from '@evolium-kit/toolkit/components';
import { EvoTokensDirective } from '@evolium-kit/toolkit/core';

/**
 * `[evoTooltip]`: os 12 placements, seta, conteúdo rico, só ícone (label),
 * atrasos, seguir o cursor, controlado, elemento desactivado, tokens, junto à
 * borda (vira) e dentro de um modal (Escape).
 */
@Component({
  selector: 'app-tooltip-demo',
  imports: [EvoCard, EvoButton, EvoModal, EvoTooltip, EvoTokensDirective],
  templateUrl: './tooltip-demo.html',
  styleUrl: '../shared/demo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TooltipDemo {
  protected readonly placements: EvoTooltipPlacement[] = [
    'top-start',
    'top',
    'top-end',
    'left-start',
    'left',
    'left-end',
    'right-start',
    'right',
    'right-end',
    'bottom-start',
    'bottom',
    'bottom-end',
  ];
  protected readonly borda = signal(false);
  protected readonly controlado = signal(false);
  protected readonly aberto = signal(false);
}
