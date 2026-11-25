import { InjectionToken, Provider } from '@angular/core';
import { EvoErrorMessage } from '../text-field/text-field.messages';

/** Textos do `EvoRadioGroup`, sobreponíveis por `provideEvoRadioMessages()`. */
export interface EvoRadioMessages {
  /** Mensagem por chave de erro de validação (`required`, …). */
  readonly errors: Readonly<Record<string, EvoErrorMessage>>;
  /** Para uma chave de erro sem mensagem própria. */
  readonly fallbackError: string;
}

/** As mensagens por omissão, em português. */
export const EVO_RADIO_DEFAULT_MESSAGES: EvoRadioMessages = {
  errors: {
    required: 'Escolha uma opção.',
  },
  fallbackError: 'Valor inválido.',
};

export const EVO_RADIO_MESSAGES = new InjectionToken<EvoRadioMessages>('EVO_RADIO_MESSAGES', {
  providedIn: 'root',
  factory: () => EVO_RADIO_DEFAULT_MESSAGES,
});

/** O que se pode sobrepor: tudo opcional, e `errors` junta-se às omissões. */
export type EvoRadioMessagesOverride = Partial<Omit<EvoRadioMessages, 'errors'>> & {
  readonly errors?: Readonly<Record<string, EvoErrorMessage>>;
};

/**
 * Sobrepõe as mensagens de todos os `evo-radio-group` da aplicação (ou de uma
 * rota/componente, se usado nos seus `providers`).
 *
 * ```ts
 * provideEvoRadioMessages({ errors: { required: 'Indique a forma de pagamento.' } })
 * ```
 */
export function provideEvoRadioMessages(mensagens: EvoRadioMessagesOverride): Provider {
  return {
    provide: EVO_RADIO_MESSAGES,
    useValue: {
      ...EVO_RADIO_DEFAULT_MESSAGES,
      ...mensagens,
      errors: { ...EVO_RADIO_DEFAULT_MESSAGES.errors, ...mensagens.errors },
    } satisfies EvoRadioMessages,
  };
}
