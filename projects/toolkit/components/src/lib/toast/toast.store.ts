import {
  Injectable,
  InjectionToken,
  Signal,
  WritableSignal,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Subject } from 'rxjs';
import { EvoToastRef } from './toast-ref';
import { EvoToastCloseReason, EvoToastConfig, EvoToastPosition } from './toast.types';

/** Opções globais dos toasts, por `provideEvoToasts()`. */
export interface EvoToastOptions {
  /** Posição por omissão. `bottom-end`. */
  readonly position?: EvoToastPosition;
  /** Quantos toasts se vêem ao mesmo tempo, por posição; os outros esperam em fila. 3. */
  readonly limit?: number;
  /** Duração por omissão (ms) dos toasts que fecham sozinhos. 5000. */
  readonly duration?: number;
  /**
   * Custom properties `--evo-*` aplicadas ao contentor dos toasts (que vive no fim do
   * `<body>`, fora de qualquer `[evoTokens]`). Chaves como em `[evoTokens]`:
   * `'toast-bg'` ou `'--evo-toast-bg'`.
   */
  readonly tokens?: Readonly<Record<string, string>>;
}

export const EVO_TOAST_OPTIONS = new InjectionToken<EvoToastOptions>('EVO_TOAST_OPTIONS', {
  providedIn: 'root',
  factory: () => ({}),
});

export const EVO_TOAST_DEFAULTS = {
  position: 'bottom-end' as EvoToastPosition,
  limit: 3,
  duration: 5000,
  /** Quando há acção o utilizador precisa de mais tempo para a ler e usar. */
  durationWithAction: 8000,
};

/** Um toast no estado: a configuração (que `update()` altera) e a fase do seu ciclo de vida. */
export interface EvoToastEntry {
  readonly id: string;
  readonly position: EvoToastPosition;
  readonly config: WritableSignal<EvoToastConfig>;
  /** Sobe a cada `update()`: o cartão reinicia o tempo e a barra. */
  readonly version: WritableSignal<number>;
  /** O cartão está a fazer a animação de saída. */
  readonly closing: WritableSignal<boolean>;
  readonly ref: EvoToastRef;
  reason: EvoToastCloseReason | null;
}

let proximoId = 0;

/**
 * O estado dos toasts: a lista, a fila e o ciclo de vida de cada um. Interno — usa-se
 * o `EvoToastService`. Não conhece overlays: quem os desenha lê `visiveis()`.
 */
@Injectable({ providedIn: 'root' })
export class EvoToastStore {
  private readonly opcoes = inject(EVO_TOAST_OPTIONS);
  private readonly lista = signal<readonly EvoToastEntry[]>([]);

  readonly entradas: Signal<readonly EvoToastEntry[]> = this.lista.asReadonly();
  readonly limite = Math.max(1, this.opcoes.limit ?? EVO_TOAST_DEFAULTS.limit);
  /** Emite a posição de cada toast que acabou de sair. */
  readonly removido = new Subject<EvoToastPosition>();

  /** As refs dos toasts abertos (visíveis ou em fila), do mais antigo para o mais recente. */
  readonly refs = computed(() => this.lista().map((e) => e.ref));

  /** Os que se vêem numa posição: os `limit` mais antigos; os outros esperam. */
  visiveis(posicao: EvoToastPosition): readonly EvoToastEntry[] {
    return this.lista()
      .filter((e) => e.position === posicao)
      .slice(0, this.limite);
  }

  posicaoPorOmissao(): EvoToastPosition {
    return this.opcoes.position ?? EVO_TOAST_DEFAULTS.position;
  }

  /** Abre um toast, ou actualiza o que tem o mesmo `id`. */
  abrir(config: EvoToastConfig): { entrada: EvoToastEntry; novo: boolean } {
    const existente = config.id ? this.lista().find((e) => e.id === config.id) : undefined;
    if (existente) {
      this.actualizar(existente, config);
      return { entrada: existente, novo: false };
    }

    const id = config.id ?? `evo-toast-${proximoId++}`;
    const entrada: EvoToastEntry = {
      id,
      position: config.position ?? this.posicaoPorOmissao(),
      config: signal({ ...config, id }),
      version: signal(0),
      closing: signal(false),
      ref: new EvoToastRef(id, {
        update: (patch) => {
          const e = this.lista().find((x) => x.id === id);
          if (e) this.actualizar(e, patch);
        },
        dismiss: () => {
          const e = this.lista().find((x) => x.id === id);
          if (e) this.pedirFecho(e, 'dismiss');
        },
      }),
      reason: null,
    };
    this.lista.update((l) => [...l, entrada]);
    return { entrada, novo: true };
  }

  actualizar(entrada: EvoToastEntry, patch: Partial<EvoToastConfig>): void {
    if (entrada.closing()) return;
    // `position` e `id` não mudam: o toast já está num sítio e é identificado por eles.
    const { position: _p, id: _i, ...resto } = patch;
    entrada.config.update((c) => ({ ...c, ...resto }));
    entrada.version.update((v) => v + 1);
  }

  /** Reinicia o tempo dos toasts visíveis com barra de tempo (a barra recomeça com o cartão). */
  reiniciarBarras(posicao: EvoToastPosition): void {
    for (const e of this.visiveis(posicao)) {
      if (e.config().showProgress) e.version.update((v) => v + 1);
    }
  }

  /** Começa a saída. Um toast em fila (sem cartão) sai logo. */
  pedirFecho(entrada: EvoToastEntry, motivo: EvoToastCloseReason): void {
    if (entrada.closing() || entrada.reason) return;
    entrada.reason = motivo;
    if (this.visiveis(entrada.position).includes(entrada)) entrada.closing.set(true);
    else this.concluirFecho(entrada);
  }

  pedirFechoDeTodos(): void {
    for (const e of this.lista()) this.pedirFecho(e, 'dismiss');
  }

  /** O cartão acabou a animação de saída: tira-o da lista (a fila avança). */
  concluirFecho(entrada: EvoToastEntry): void {
    if (!this.lista().includes(entrada)) return;
    this.lista.update((l) => l.filter((e) => e !== entrada));
    entrada.ref._concluir(entrada.reason ?? 'dismiss');
    this.removido.next(entrada.position);
  }

  /** `true` quando ainda há toasts (visíveis ou em fila) numa posição. */
  temEm(posicao: EvoToastPosition): boolean {
    return this.lista().some((e) => e.position === posicao);
  }

  /** A duração efectiva (ms) de uma configuração: `0` não fecha sozinho. */
  duracao(config: EvoToastConfig): number {
    if (config.duration !== undefined) return Math.max(0, config.duration);
    if (config.tone === 'error' || config.tone === 'loading') return 0;
    const base = this.opcoes.duration ?? EVO_TOAST_DEFAULTS.duration;
    if (base <= 0) return 0;
    return config.action ? Math.max(base, EVO_TOAST_DEFAULTS.durationWithAction) : base;
  }
}
