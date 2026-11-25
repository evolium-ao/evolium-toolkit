import { InjectionToken, Provider } from '@angular/core';
import { EvoErrorMessage } from '../text-field/text-field.messages';

/** Textos do `EvoCheckbox`, sobreponíveis por `provideEvoCheckboxMessages()`. */
export interface EvoCheckboxMessages {
  /** Mensagem por chave de erro de validação (`required`, …). */
  readonly errors: Readonly<Record<string, EvoErrorMessage>>;
  /** Para uma chave de erro sem mensagem própria. */
  readonly fallbackError: string;
}

/** As mensagens por omissão, em português. */
export const EVO_CHECKBOX_DEFAULT_MESSAGES: EvoCheckboxMessages = {
  errors: {
    required: 'É necessário marcar esta opção.',
  },
  fallbackError: 'Valor inválido.',
};

export const EVO_CHECKBOX_MESSAGES = new InjectionToken<EvoCheckboxMessages>(
  'EVO_CHECKBOX_MESSAGES',
  { providedIn: 'root', factory: () => EVO_CHECKBOX_DEFAULT_MESSAGES },
);

/** O que se pode sobrepor: tudo opcional, e `errors` junta-se às omissões. */
export type EvoCheckboxMessagesOverride = Partial<Omit<EvoCheckboxMessages, 'errors'>> & {
  readonly errors?: Readonly<Record<string, EvoErrorMessage>>;
};

/**
 * Sobrepõe as mensagens de todos os `evo-checkbox` da aplicação (ou de uma
 * rota/componente, se usado nos seus `providers`).
 *
 * ```ts
 * provideEvoCheckboxMessages({ errors: { required: 'Tem de aceitar os termos.' } })
 * ```
 */
export function provideEvoCheckboxMessages(mensagens: EvoCheckboxMessagesOverride): Provider {
  return {
    provide: EVO_CHECKBOX_MESSAGES,
    useValue: {
      ...EVO_CHECKBOX_DEFAULT_MESSAGES,
      ...mensagens,
      errors: { ...EVO_CHECKBOX_DEFAULT_MESSAGES.errors, ...mensagens.errors },
    } satisfies EvoCheckboxMessages,
  };
}
