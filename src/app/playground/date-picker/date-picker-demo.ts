import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { EvoButton, EvoCard, EvoDatePicker, EvoModal } from '@evolium-kit/toolkit/components';
import { EvoTokensDirective } from '@evolium-kit/toolkit/core';

/**
 * `<evo-date-picker>`: básico, formato, formulário (obrigatório, min/max), datas
 * bloqueadas, semana, desactivado/só de leitura, tamanhos, tokens, junto à borda
 * (vira) e dentro de um modal (Escape).
 */
@Component({
  selector: 'app-date-picker-demo',
  imports: [EvoCard, EvoButton, EvoModal, EvoDatePicker, EvoTokensDirective, ReactiveFormsModule],
  templateUrl: './date-picker-demo.html',
  styleUrl: '../shared/demo.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerDemo {
  protected readonly basico = signal<string | null>(null);
  protected readonly iso = signal<string | null>('2026-03-28');

  protected readonly formulario = new FormGroup({
    nascimento: new FormControl<string | null>(null, [Validators.required]),
    entrega: new FormControl<string | null>(null),
  });
  protected readonly enviado = signal('');
  protected readonly minEntrega = '2026-11-05';
  protected readonly maxEntrega = '2026-12-20';

  /** Fins-de-semana e o dia de Natal não se podem escolher. */
  protected readonly bloqueada = (iso: string): boolean => {
    const [y, m, d] = iso.split('-').map(Number);
    const dia = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return dia === 0 || dia === 6 || (m === 12 && d === 25);
  };
  protected readonly util = signal<string | null>(null);

  protected readonly semana = signal<string | null>('2026-11-18');

  protected readonly borda = signal(false);
  protected readonly noModal = signal<string | null>(null);
  protected readonly aberto = signal(false);

  protected enviar(): void {
    this.formulario.markAllAsTouched();
    this.enviado.set(
      this.formulario.valid
        ? `válido: ${JSON.stringify(this.formulario.getRawValue())}`
        : 'inválido: ' + JSON.stringify(this.formulario.errors ?? this.erros()),
    );
  }

  private erros(): unknown {
    const { nascimento, entrega } = this.formulario.controls;
    return { nascimento: nascimento.errors, entrega: entrega.errors };
  }
}
