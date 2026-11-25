import { EvoComponentMeta } from '@evolium-kit/toolkit/core';

/**
 * Metadados para o Theme Studio.
 *
 * Cada token aqui tem de existir em toast.css (ou ser lido por `toast.service.ts`, o
 * `z-index`), e vice-versa: o painel de propriedades é gerado a partir desta lista.
 */
export const evoToastMeta: EvoComponentMeta = {
  id: 'toast',
  label: 'Toast',
  category: 'Superfícies',
  tags: ['notificação', 'aviso', 'snackbar', 'mensagem', 'feedback', 'overlay'],
  tokens: [
    // --- caixa
    {
      name: 'toast-bg',
      label: 'Cor de fundo',
      type: 'color',
      fallback: '--evo-color-surface-raised',
    },
    {
      name: 'toast-fg',
      label: 'Cor do texto',
      type: 'color',
      fallback: '--evo-color-on-surface',
    },
    {
      name: 'toast-border-color',
      label: 'Cor da borda',
      type: 'color',
      fallback: '--evo-color-border',
    },
    {
      name: 'toast-radius',
      label: 'Raio',
      type: 'length',
      min: 0,
      max: 24,
      unit: 'px',
      fallback: '--evo-radius-md',
    },
    {
      name: 'toast-shadow',
      label: 'Sombra',
      type: 'shadow',
      fallback: '--evo-elevation-2',
    },
    // --- tons
    {
      name: 'toast-success-color',
      label: 'Cor do sucesso',
      type: 'color',
      fallback: '--evo-color-success',
      hint: 'Ícone, barra lateral e barra de tempo.',
    },
    {
      name: 'toast-error-color',
      label: 'Cor do erro',
      type: 'color',
      fallback: '--evo-color-danger',
    },
    {
      name: 'toast-warning-color',
      label: 'Cor do aviso',
      type: 'color',
      fallback: '--evo-color-warning',
    },
    {
      name: 'toast-info-color',
      label: 'Cor da informação',
      type: 'color',
      fallback: '--evo-color-primary',
    },
    {
      name: 'toast-accent-width',
      label: 'Largura da barra lateral',
      type: 'length',
      min: 0,
      max: 12,
      unit: 'px',
      hint: '4px por omissão. 0 esconde a barra lateral colorida.',
    },
    {
      name: 'toast-icon-size',
      label: 'Tamanho do ícone',
      type: 'length',
      min: 12,
      max: 40,
      unit: 'px',
      hint: '20px por omissão.',
    },
    {
      name: 'toast-progress-height',
      label: 'Altura da barra de tempo',
      type: 'length',
      min: 1,
      max: 10,
      unit: 'px',
      hint: '3px por omissão. Só com `showProgress`.',
    },
    // --- espaço e texto
    {
      name: 'toast-width',
      label: 'Largura máxima',
      type: 'length',
      min: 200,
      max: 640,
      unit: 'px',
      hint: '360px por omissão. Em ecrãs estreitos encolhe para caber.',
    },
    {
      name: 'toast-gap',
      label: 'Espaço entre toasts',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-space-sm',
    },
    {
      name: 'toast-offset',
      label: 'Folga à borda do ecrã',
      type: 'length',
      min: 0,
      max: 64,
      unit: 'px',
      fallback: '--evo-space-lg',
    },
    {
      name: 'toast-padding',
      label: 'Espaço interior',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-space-md',
    },
    {
      name: 'toast-description-font-size',
      label: 'Tamanho da descrição',
      type: 'length',
      min: 10,
      max: 24,
      unit: 'px',
      fallback: '--evo-font-size-sm',
    },
    // --- movimento e camadas
    {
      name: 'toast-duration',
      label: 'Duração da animação',
      type: 'number',
      min: 0,
      max: 1000,
      step: 10,
      unit: 'ms',
      fallback: '--evo-duration-fast',
      hint: 'Entrada e saída do cartão. Sem animação com prefers-reduced-motion.',
    },
    {
      name: 'toast-z-index',
      label: 'z-index',
      type: 'number',
      min: 0,
      max: 10000,
      step: 50,
      hint: '1600 por omissão: acima dos modais (1000) e dos tooltips. Aplica-se ao contentor dos toasts.',
    },
  ],
};
