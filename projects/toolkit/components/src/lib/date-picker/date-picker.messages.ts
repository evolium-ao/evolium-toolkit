import { InjectionToken, Provider } from '@angular/core';
import { EvoErrorMessage } from '../text-field/text-field.messages';

/** Textos e locale do `EvoDatePicker`, sobreponíveis por `provideEvoDatePickerMessages()`. */
export interface EvoDatePickerMessages {
  /**
   * O locale dos nomes de meses e dias e do primeiro dia da semana (`Intl`). Por omissão
   * `pt`: o `LOCALE_ID` do Angular é `en-US` salvo configuração, e misturaria meses em
   * inglês com as mensagens em português. O input `locale` sobrepõe-no por instância.
   */
  readonly locale: string;
  /**
   * Mensagem por chave de erro: `required`, `evoDateIncomplete` (texto a meio), `evoDate`
   * (não é uma data), `evoDateMin`, `evoDateMax` (recebem `{ min }` / `{ max }` já no
   * formato do campo) e `evoDateDisabled`.
   */
  readonly errors: Readonly<Record<string, EvoErrorMessage>>;
  readonly fallbackError: string;
  readonly openCalendar: string;
  readonly closeCalendar: string;
  readonly dialogLabel: string;
  readonly previousMonth: string;
  readonly nextMonth: string;
  readonly previousYear: string;
  readonly nextYear: string;
  readonly previousYears: string;
  readonly nextYears: string;
  /** Nome do botão do rótulo na vista de dias (passa à de meses). */
  readonly chooseMonth: string;
  /** Nome do botão do rótulo na vista de meses (passa à de anos). */
  readonly chooseYear: string;
  /** Nome do botão do rótulo na vista de anos. */
  readonly yearsLabel: string;
  readonly today: string;
  readonly clear: string;
  /** Cabeçalho da coluna do número da semana. */
  readonly weekNumber: string;
  /** As letras do `placeholder` gerado a partir do formato (`dd/mm/aaaa`). */
  readonly placeholderDay: string;
  readonly placeholderMonth: string;
  readonly placeholderYear: string;
}

/** As mensagens por omissão, em português. */
export const EVO_DATE_PICKER_DEFAULT_MESSAGES: EvoDatePickerMessages = {
  locale: 'pt',
  errors: {
    required: 'Indique uma data.',
    evoDateIncomplete: 'Data incompleta.',
    evoDate: 'Data inválida.',
    evoDateMin: (d) => `A data tem de ser igual ou posterior a ${(d as { min: string }).min}.`,
    evoDateMax: (d) => `A data tem de ser igual ou anterior a ${(d as { max: string }).max}.`,
    evoDateDisabled: 'Esta data não está disponível.',
  },
  fallbackError: 'Valor inválido.',
  openCalendar: 'Abrir calendário',
  closeCalendar: 'Fechar calendário',
  dialogLabel: 'Escolher data',
  previousMonth: 'Mês anterior',
  nextMonth: 'Mês seguinte',
  previousYear: 'Ano anterior',
  nextYear: 'Ano seguinte',
  previousYears: 'Anos anteriores',
  nextYears: 'Anos seguintes',
  chooseMonth: 'Escolher o mês',
  chooseYear: 'Escolher o ano',
  yearsLabel: 'Anos',
  today: 'Hoje',
  clear: 'Limpar',
  weekNumber: 'Sem.',
  placeholderDay: 'dd',
  placeholderMonth: 'mm',
  placeholderYear: 'aaaa',
};

export const EVO_DATE_PICKER_MESSAGES = new InjectionToken<EvoDatePickerMessages>(
  'EVO_DATE_PICKER_MESSAGES',
  { providedIn: 'root', factory: () => EVO_DATE_PICKER_DEFAULT_MESSAGES },
);

/** O que se pode sobrepor: tudo opcional, e `errors` junta-se às omissões. */
export type EvoDatePickerMessagesOverride = Partial<Omit<EvoDatePickerMessages, 'errors'>> & {
  readonly errors?: Readonly<Record<string, EvoErrorMessage>>;
};

/**
 * Sobrepõe os textos (e o locale) de todos os `evo-date-picker` da aplicação, ou de uma
 * rota/componente se usado nos seus `providers`.
 *
 * ```ts
 * provideEvoDatePickerMessages({ locale: 'pt-AO', today: 'Hoje mesmo' })
 * ```
 */
export function provideEvoDatePickerMessages(mensagens: EvoDatePickerMessagesOverride): Provider {
  return {
    provide: EVO_DATE_PICKER_MESSAGES,
    useValue: {
      ...EVO_DATE_PICKER_DEFAULT_MESSAGES,
      ...mensagens,
      errors: { ...EVO_DATE_PICKER_DEFAULT_MESSAGES.errors, ...mensagens.errors },
    } satisfies EvoDatePickerMessages,
  };
}
