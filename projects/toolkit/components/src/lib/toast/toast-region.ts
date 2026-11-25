import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EvoToast } from './evo-toast';
import { EvoToastEntry, EvoToastStore } from './toast.store';
import { EvoToastCloseReason, EvoToastPosition } from './toast.types';

/**
 * O contentor de uma posição: empilha os toasts visíveis (os que passam do limite esperam
 * em fila). É desenhado pelo `EvoToastService` num overlay do CDK — não se usa à mão.
 */
@Component({
  selector: 'evo-toast-region',
  imports: [EvoToast],
  template: `
    @for (e of entradas(); track e.id) {
      @let c = e.config();
      <evo-toast
        [tone]="c.tone ?? 'neutral'"
        [message]="c.message"
        [description]="c.description ?? null"
        [icon]="c.icon ?? null"
        [action]="c.action ?? null"
        [closable]="c.closable ?? true"
        [duration]="store.duracao(c)"
        [showProgress]="c.showProgress ?? false"
        [dismissOnClick]="c.dismissOnClick ?? false"
        [version]="e.version()"
        [closing]="e.closing()"
        [ref]="e.ref"
        (closeRequested)="pedirFecho(e, $event)"
        (actionClicked)="accionar(e)"
        (closed)="store.concluirFecho(e)"
      />
    }
  `,
  styleUrl: './toast.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'evo-toast-region',
    '[attr.data-evo-position]': 'position()',
  },
})
export class EvoToastRegion {
  readonly position = input.required<EvoToastPosition>();

  protected readonly store = inject(EvoToastStore);
  protected readonly entradas = computed(() => this.store.visiveis(this.position()));

  protected pedirFecho(entrada: EvoToastEntry, motivo: EvoToastCloseReason): void {
    this.store.pedirFecho(entrada, motivo);
  }

  protected accionar(entrada: EvoToastEntry): void {
    const accao = entrada.config().action;
    accao?.handler?.(entrada.ref);
    if (!accao?.keepOpen) this.store.pedirFecho(entrada, 'action');
  }
}
