import { EvoToastCloseReason, EvoToastConfig } from './toast.types';

/** O que a referência pede ao estado; fica escondido de quem usa o toast. */
export interface EvoToastRefOperations {
  update(patch: Partial<EvoToastConfig>): void;
  dismiss(): void;
}

/**
 * A referência de um toast aberto: fecha-o, actualiza-o e diz quando e porquê fechou.
 *
 * ```ts
 * const ref = toasts.info('A enviar…', { duration: 0 });
 * ref.update({ tone: 'success', message: 'Enviado.', duration: undefined });
 * await ref.closed; // 'timeout'
 * ```
 */
export class EvoToastRef {
  /** Resolve com o motivo, depois de o toast sair do ecrã. */
  readonly closed: Promise<EvoToastCloseReason>;

  private resolver!: (motivo: EvoToastCloseReason) => void;
  private fechado = false;

  constructor(
    readonly id: string,
    private readonly operacoes: EvoToastRefOperations,
  ) {
    this.closed = new Promise((resolve) => (this.resolver = resolve));
  }

  /** `false` depois de o toast ter fechado. */
  get isOpen(): boolean {
    return !this.fechado;
  }

  /** Junta `patch` à configuração; `undefined` repõe o valor por omissão. Não faz nada se já fechou. */
  update(patch: Partial<EvoToastConfig>): void {
    if (!this.fechado) this.operacoes.update(patch);
  }

  /** Fecha o toast (com a animação de saída). */
  dismiss(): void {
    if (!this.fechado) this.operacoes.dismiss();
  }

  /** @internal — chamado pelo estado quando o toast sai. */
  _concluir(motivo: EvoToastCloseReason): void {
    if (this.fechado) return;
    this.fechado = true;
    this.resolver(motivo);
  }
}
