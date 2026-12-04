import { TemplateRef } from '@angular/core';
import type { EvoToastRef } from './toast-ref';

/** O tom do toast: cor, ícone e anúncio. Um tom desconhecido fica neutro (sem ícone próprio). */
export type EvoToastTone =
  'neutral' | 'success' | 'error' | 'warning' | 'info' | 'loading' | (string & {});

/** Onde os toasts aparecem. `start`/`end` seguem o sentido do texto. */
export type EvoToastPosition =
  'top-start' | 'top-center' | 'top-end' | 'bottom-start' | 'bottom-center' | 'bottom-end';

/** O contexto de um `<ng-template>` usado como mensagem, descrição ou ícone. */
export interface EvoToastTemplateContext {
  /** A referência do toast: `ref.dismiss()`, `ref.update()`. */
  readonly $implicit: EvoToastRef;
}

/** Texto simples ou um `<ng-template>` com conteúdo rico. */
export type EvoToastContent = string | TemplateRef<EvoToastTemplateContext>;

/** Porque é que o toast fechou. */
export type EvoToastCloseReason =
  'timeout' | 'close-button' | 'escape' | 'click' | 'action' | 'dismiss';

export interface EvoToastAction {
  /** Texto do botão (ex.: "Desfazer"). */
  readonly label: string;
  /** Corre ao clicar. */
  readonly handler?: (ref: EvoToastRef) => void;
  /** Não fecha o toast depois do clique (por omissão fecha). */
  readonly keepOpen?: boolean;
}

export interface EvoToastConfig {
  /**
   * Identifica o toast: abrir outro com o mesmo `id` **actualiza** o que está aberto
   * (e reinicia o tempo) em vez de empilhar um novo.
   */
  readonly id?: string;
  readonly message: EvoToastContent;
  readonly description?: EvoToastContent;
  readonly tone?: EvoToastTone;
  /**
   * Milissegundos até fechar sozinho; `0` não fecha sozinho. Por omissão: o do
   * `provideEvoToasts()` (5000); `0` nos tons `error` e `loading`; pelo menos 8000
   * quando há `action`.
   */
  readonly duration?: number;
  /** Só se aplica ao abrir; `update()` não muda a posição. */
  readonly position?: EvoToastPosition;
  readonly action?: EvoToastAction;
  /** Mostra o botão ×. Por omissão sim. */
  readonly closable?: boolean;
  /** Ícone próprio; `false` esconde o ícone. */
  readonly icon?: TemplateRef<EvoToastTemplateContext> | false;
  /** Barra com o tempo que falta (só com `duration` > 0). */
  readonly showProgress?: boolean;
  /** Um clique no toast (fora dos botões) fecha-o. */
  readonly dismissOnClick?: boolean;
  /**
   * Texto lido pelos leitores de ecrã ao abrir. Por omissão junta o tom, a mensagem e a
   * descrição; **obrigatório** se a mensagem for um `<ng-template>` (senão nada é anunciado).
   */
  readonly announce?: string;
}

/** O que `promise()` mostra em cada fase. */
export interface EvoToastPromiseMessages<T> {
  readonly loading: EvoToastContent;
  readonly success: EvoToastContent | ((valor: T) => EvoToastContent);
  readonly error: EvoToastContent | ((erro: unknown) => EvoToastContent);
}
