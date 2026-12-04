import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  EvoButton,
  EvoCard,
  EvoModal,
  EvoToastPosition,
  EvoToastService,
} from '@evolium-kit/toolkit/components';

/**
 * `EvoToastService`: tons, descrição, acção, actualizar por id, `promise()`, as 6
 * posições, barra de tempo, fila (limite 3), conteúdo rico e um toast aberto por cima
 * de um modal.
 */
@Component({
  selector: 'app-toast-demo',
  imports: [EvoCard, EvoButton, EvoModal],
  templateUrl: './toast-demo.html',
  styleUrl: '../shared/demo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastDemo {
  protected readonly toasts = inject(EvoToastService);

  protected readonly posicoes: EvoToastPosition[] = [
    'top-start',
    'top-center',
    'top-end',
    'bottom-start',
    'bottom-center',
    'bottom-end',
  ];
  protected readonly modalAberto = signal(false);
  protected readonly apagados = signal<string[]>([]);
  private contador = 0;

  protected apagar(): void {
    const nome = `Registo ${++this.contador}`;
    this.apagados.update((l) => [...l, nome]);
    this.toasts.info(`${nome} apagado.`, {
      action: {
        label: 'Desfazer',
        handler: () => this.apagados.update((l) => l.filter((x) => x !== nome)),
      },
    });
  }

  protected falhar(): void {
    this.toasts.error('Não foi possível guardar.', {
      description: 'Verifique a ligação e tente de novo.',
      action: {
        label: 'Tentar de novo',
        handler: () => this.toasts.success('Guardado à segunda.'),
      },
    });
  }

  protected guardarPorId(): void {
    const ref = this.toasts.show({
      id: 'gravar',
      message: 'A guardar…',
      tone: 'loading',
      duration: 0,
    });
    setTimeout(
      () => ref.update({ message: 'Guardado.', tone: 'success', duration: undefined }),
      1500,
    );
  }

  protected enviar(falha: boolean): void {
    const pedido = new Promise<number>((resolve, reject) =>
      setTimeout(() => (falha ? reject(new Error('sem rede')) : resolve(3)), 1500),
    );
    this.toasts
      .promise(pedido, {
        loading: 'A enviar ficheiros…',
        success: (n) => `${n} ficheiros enviados.`,
        error: (e) => `Falhou o envio: ${(e as Error).message}.`,
      })
      .catch(() => undefined);
  }

  protected fila(): void {
    for (let i = 1; i <= 5; i++) this.toasts.info(`Toast ${i} de 5`, { duration: 4000 });
  }
}
