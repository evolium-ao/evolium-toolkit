import { TestBed } from '@angular/core/testing';
import { EvoModalService, EvoToastService } from '@evolium-kit/toolkit/components';
import type { EvoError } from '@evolium-kit/toolkit/services';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EvoCrudHookContext, EvoCrudHooks } from '../crud.types';
import { crudToasts } from './crud-toasts';

describe('crudToasts', () => {
  const toasts = { success: vi.fn() };
  const modals = { error: vi.fn() };
  const ctx = {} as EvoCrudHookContext;
  let hooks: EvoCrudHooks;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: EvoToastService, useValue: toasts },
        { provide: EvoModalService, useValue: modals },
      ],
    });
    hooks = TestBed.runInInjectionContext(() => crudToasts());
  });

  it('o sucesso de cada escrita é um toast, não um modal', () => {
    hooks.afterCreate?.(ctx, {} as never);
    hooks.afterUpdate?.(ctx, {} as never);
    hooks.afterRemove?.(ctx, 1);
    expect(toasts.success.mock.calls.map((c) => c[0])).toEqual([
      'Registo guardado com sucesso.',
      'Registo actualizado com sucesso.',
      'Registo apagado com sucesso.',
    ]);
    expect(modals.error).not.toHaveBeenCalled();
  });

  it('os textos são sobreponíveis', () => {
    const custom = TestBed.runInInjectionContext(() => crudToasts({ create: 'Criado.' }));
    custom.afterCreate?.(ctx, {} as never);
    expect(toasts.success).toHaveBeenCalledWith('Criado.');
  });

  it('o erro continua a ser um modal, e não se repete se já está no formulário', () => {
    const erro = { message: 'Sem rede' } as EvoError;
    hooks.onError?.(ctx, erro, 'update', { shownInForm: true });
    expect(modals.error).not.toHaveBeenCalled();
    hooks.onError?.(ctx, erro, 'update', { shownInForm: false });
    expect(modals.error).toHaveBeenCalledWith('Sem rede', 'Não foi possível actualizar');
    expect(toasts.success).not.toHaveBeenCalled();
  });
});
