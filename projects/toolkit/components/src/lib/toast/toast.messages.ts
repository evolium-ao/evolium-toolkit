import { InjectionToken, Provider } from '@angular/core';

/** Textos do `EvoToast`, sobreponíveis por `provideEvoToastMessages()`. */
export interface EvoToastMessages {
  /** Rótulo acessível do botão ×. */
  readonly close: string;
  /** O tom, dito antes da mensagem (anúncio e leitura do toast). */
  readonly success: string;
  readonly error: string;
  readonly warning: string;
  readonly info: string;
  readonly loading: string;
}

/** As mensagens por omissão, em português. */
export const EVO_TOAST_DEFAULT_MESSAGES: EvoToastMessages = {
  close: 'Fechar',
  success: 'Sucesso',
  error: 'Erro',
  warning: 'Atenção',
  info: 'Informação',
  loading: 'A carregar',
};

export const EVO_TOAST_MESSAGES = new InjectionToken<EvoToastMessages>('EVO_TOAST_MESSAGES', {
  providedIn: 'root',
  factory: () => EVO_TOAST_DEFAULT_MESSAGES,
});

/**
 * Sobrepõe os textos de todos os toasts da aplicação.
 *
 * ```ts
 * provideEvoToastMessages({ close: 'Dispensar', error: 'Falha' })
 * ```
 */
export function provideEvoToastMessages(mensagens: Partial<EvoToastMessages>): Provider {
  return {
    provide: EVO_TOAST_MESSAGES,
    useValue: { ...EVO_TOAST_DEFAULT_MESSAGES, ...mensagens } satisfies EvoToastMessages,
  };
}
