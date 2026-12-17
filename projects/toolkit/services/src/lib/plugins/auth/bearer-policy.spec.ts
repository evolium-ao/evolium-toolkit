import { signal } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createBearerPolicy } from './bearer-policy';

describe('createBearerPolicy', () => {
  const APP = 'https://app.exemplo.ao';

  afterEach(() => vi.restoreAllMocks());

  function politica(baseUrl = 'https://api.exemplo.ao', trustedOrigins?: string[]) {
    return createBearerPolicy({ baseUrl: signal(baseUrl), trustedOrigins, appOrigin: APP });
  }

  it('deixa passar a origem da aplicação e os URLs relativos', () => {
    const pode = politica();
    expect(pode('/api/facturas')).toBe(true);
    expect(pode('facturas')).toBe(true);
    expect(pode(`${APP}/api/x`)).toBe(true);
  });

  it('deixa passar a origem do withBaseUrl()', () => {
    expect(politica()('https://api.exemplo.ao/facturas')).toBe(true);
  });

  it('segue a URL base quando esta muda (multi-inquilino)', () => {
    const base = signal('https://a.exemplo.ao');
    const pode = createBearerPolicy({ baseUrl: base, appOrigin: APP });
    expect(pode('https://b.exemplo.ao/x')).toBe(false);
    base.set('https://b.exemplo.ao');
    expect(pode('https://b.exemplo.ao/x')).toBe(true);
  });

  it('deixa passar as origens de trustedOrigins, e só essas', () => {
    const pode = politica(undefined, ['https://ficheiros.exemplo.ao/qualquer/caminho']);
    expect(pode('https://ficheiros.exemplo.ao/doc.pdf')).toBe(true);
    // Outro esquema ou outra porta é outra origem.
    expect(pode('http://ficheiros.exemplo.ao/doc.pdf')).toBe(false);
    expect(pode('https://ficheiros.exemplo.ao:8443/doc.pdf')).toBe(false);
  });

  it.each([
    ['outra origem', 'https://terceiro.ao/x'],
    ['relativo ao protocolo', '//terceiro.ao/x'],
    ['barras invertidas', '\\\\terceiro.ao/x'],
    // `${base}${path}` com um path "@…" passa a origem para depois do @.
    ['userinfo vindo da concatenação', 'https://api.exemplo.ao@terceiro.ao/x'],
    ['subdomínio parecido', 'https://api.exemplo.ao.terceiro.ao/x'],
    ['data:', 'data:text/plain,x'],
  ])('recusa %s', (_nome, url) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(politica()(url)).toBe(false);
  });

  it('no servidor (sem origem da aplicação) continua a aceitar relativos', () => {
    const pode = createBearerPolicy({ baseUrl: signal('/api'), appOrigin: null });
    expect(pode('/api/facturas')).toBe(true);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(pode('https://terceiro.ao/x')).toBe(false);
  });

  it('ignora, com aviso, entradas inválidas em trustedOrigins', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const pode = politica(undefined, ['nao-e-uma-origem']);
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('nao-e-uma-origem'));
    expect(pode('https://api.exemplo.ao/x')).toBe(true);
  });
});
