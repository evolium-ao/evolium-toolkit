import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EvoButton, EvoCard, EvoCheckbox, EvoModal } from '@evolium-kit/toolkit/components';
import { EvoTokensDirective } from '@evolium-kit/toolkit/core';

/**
 * `<evo-checkbox>`: básico, tamanhos, indeterminado (pai/filhos), desactivada,
 * só de leitura, ajuda e erro num formulário, ícones próprios, tokens e dentro
 * de um modal.
 */
@Component({
  selector: 'app-checkbox-demo',
  imports: [EvoCard, EvoCheckbox, EvoButton, EvoModal, EvoTokensDirective, ReactiveFormsModule],
  templateUrl: './checkbox-demo.html',
  styleUrl: '../shared/demo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxDemo {
  protected readonly basico = signal(false);

  protected readonly filhos = signal([
    { id: 'a', nome: 'Facturas', marcada: true },
    { id: 'b', nome: 'Recibos', marcada: false },
    { id: 'c', nome: 'Notas de crédito', marcada: false },
  ]);
  protected readonly todas = computed(() => this.filhos().every((f) => f.marcada));
  protected readonly algumas = computed(
    () => this.filhos().some((f) => f.marcada) && !this.todas(),
  );

  protected readonly formulario = new FormGroup({
    termos: new FormControl(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    novidades: new FormControl(true, { nonNullable: true }),
  });
  protected readonly enviado = signal('');

  protected readonly noModal = signal(false);
  protected readonly aberto = signal(false);

  protected marcarTodas(marcada: boolean): void {
    this.filhos.update((l) => l.map((f) => ({ ...f, marcada })));
  }

  protected marcar(id: string, marcada: boolean): void {
    this.filhos.update((l) => l.map((f) => (f.id === id ? { ...f, marcada } : f)));
  }

  protected enviar(): void {
    this.formulario.markAllAsTouched();
    this.enviado.set(
      this.formulario.valid
        ? `válido: ${JSON.stringify(this.formulario.getRawValue())}`
        : 'inválido: aceite os termos',
    );
  }
}
