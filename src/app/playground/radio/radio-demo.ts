import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  EvoButton,
  EvoCard,
  EvoRadio,
  EvoRadioGroup,
  EvoRadioOption,
} from '@evolium-kit/toolkit/components';
import { EvoTokensDirective } from '@evolium-kit/toolkit/core';

interface Plano {
  id: number;
  nome: string;
}

/**
 * `<evo-radio-group>`: básico, horizontal, tamanhos, por dados com números,
 * objectos com `compareWith`, cartões, desactivado, só de leitura, formulário
 * obrigatório e tokens.
 */
@Component({
  selector: 'app-radio-demo',
  imports: [EvoCard, EvoRadio, EvoRadioGroup, EvoButton, EvoTokensDirective, ReactiveFormsModule],
  templateUrl: './radio-demo.html',
  styleUrl: '../shared/demo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioDemo {
  protected readonly basico = signal<string | null>('b');
  protected readonly horizontal = signal<string | null>(null);

  protected readonly meses: EvoRadioOption<number>[] = [
    { value: 1, label: 'Mensal' },
    { value: 12, label: 'Anual', hint: 'Poupa 15%' },
    { value: 24, label: 'Bienal', disabled: true },
  ];
  protected readonly duracao = signal<number | null>(12);

  protected readonly planos: Plano[] = [
    { id: 1, nome: 'Base' },
    { id: 2, nome: 'Pro' },
    { id: 3, nome: 'Empresa' },
  ];
  // Outra referência, mesmo id: só o `compareWith` a reconhece.
  protected readonly plano = signal<Plano | null>({ id: 2, nome: 'cópia do Pro' });
  protected readonly mesmoId = (a: Plano, b: Plano) => a.id === b.id;

  protected readonly cartao = signal<string | null>('pro');

  protected readonly formulario = new FormGroup({
    pagamento: new FormControl<number | null>(null, [Validators.required]),
  });
  protected readonly formas: EvoRadioOption<number>[] = [
    { value: 10, label: 'Multicaixa Express' },
    { value: 20, label: 'Transferência', hint: '2 dias úteis' },
    { value: 30, label: 'Numerário' },
  ];
  protected readonly enviado = signal('');

  protected enviar(): void {
    this.formulario.markAllAsTouched();
    const v = this.formulario.getRawValue().pagamento;
    this.enviado.set(
      this.formulario.valid ? `pagamento = ${v} (${typeof v})` : 'inválido: escolha uma opção',
    );
  }
}
