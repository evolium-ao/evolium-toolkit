import { DOCUMENT, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { cookieStorage } from './storage';

/** DOCUMENT falso que regista cada escrita em `document.cookie`. */
function documentoFalso(): { doc: { cookie: string }; escritas: string[] } {
  const escritas: string[] = [];
  const doc = {
    get cookie() {
      return '';
    },
    set cookie(valor: string) {
      escritas.push(valor);
    },
  };
  return { doc, escritas };
}

function criarNoBrowser(opcoes?: Parameters<typeof cookieStorage>[0]) {
  const { doc, escritas } = documentoFalso();
  TestBed.configureTestingModule({
    providers: [
      { provide: PLATFORM_ID, useValue: 'browser' },
      { provide: DOCUMENT, useValue: doc },
    ],
  });
  const storage = TestBed.runInInjectionContext(() => cookieStorage(opcoes));
  return { storage, escritas };
}

describe('cookieStorage no navegador', () => {
  it('marca o cookie como Secure por omissão (como no servidor)', () => {
    const { storage, escritas } = criarNoBrowser();
    storage.set('has-session', '1');
    expect(escritas[0]).toContain('evo_has-session=1');
    expect(escritas[0]).toContain('; Secure');
    expect(escritas[0]).toContain('SameSite=Lax');
  });

  it('não marca Secure com secure: false', () => {
    const { storage, escritas } = criarNoBrowser({ secure: false });
    storage.set('has-session', '1');
    expect(escritas[0]).not.toContain('Secure');
  });
});
