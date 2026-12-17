import { describe, expect, it } from 'vitest';
import { safeReturnUrl } from './safe-return-url';

describe('safeReturnUrl', () => {
  it.each([
    ['/painel', '/painel'],
    ['/painel/facturas?pagina=2#topo', '/painel/facturas?pagina=2#topo'],
    ['/', '/'],
    // Normalização do parser: continua dentro da aplicação.
    ['/a/../painel', '/painel'],
  ])('aceita o caminho interno %s', (entrada, esperado) => {
    expect(safeReturnUrl(entrada, '/omissao')).toBe(esperado);
  });

  it.each([
    ['absoluto', 'https://site-falso.ao/login'],
    ['relativo ao protocolo', '//site-falso.ao'],
    ['barra invertida', '/\\site-falso.ao'],
    ['barras invertidas no início', '\\\\site-falso.ao'],
    ['tab no meio de //', '/\t/site-falso.ao'],
    ['nova linha no meio de //', '/\n/site-falso.ao'],
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['relativo sem barra', 'painel'],
    ['vazio', ''],
    ['enorme', '/' + 'a'.repeat(3000)],
  ])('recusa %s', (_nome, entrada) => {
    expect(safeReturnUrl(entrada, '/omissao')).toBe('/omissao');
  });

  it('recusa valores que não são texto', () => {
    expect(safeReturnUrl(null)).toBe('/');
    expect(safeReturnUrl(undefined)).toBe('/');
    expect(safeReturnUrl(['/painel'])).toBe('/');
  });
});
