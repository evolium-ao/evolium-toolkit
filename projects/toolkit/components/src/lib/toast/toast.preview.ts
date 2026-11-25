import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EvoToast } from './evo-toast';

/**
 * Pré-visualização para o Theme Studio, desenhada num iframe.
 *
 * Mostra os cartões já abertos (sem serviço nem overlay): um por tom, com acção, com
 * descrição e com a barra de tempo. A barra de tempo aqui corre uma vez e fica vazia.
 */
@Component({
  selector: 'evo-toast-preview',
  imports: [EvoToast],
  template: `
    <div class="pv__stack" style="max-inline-size: 22.5rem">
      <evo-toast tone="success" message="Registo guardado." />
      <evo-toast
        tone="error"
        message="Não foi possível guardar."
        description="Verifique a ligação e tente de novo."
        [action]="{ label: 'Tentar de novo' }"
      />
      <evo-toast tone="warning" message="Sessão a expirar." [duration]="60000" showProgress />
      <evo-toast tone="info" message="Nova versão disponível." [closable]="false" />
      <evo-toast tone="loading" message="A enviar…" [closable]="false" />
      <evo-toast message="Sem tom: só texto." />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvoToastPreview {}
