import { EvoComponentMeta } from '@evolium-kit/toolkit/core';

/**
 * Metadados para o Theme Studio.
 *
 * Cada token aqui tem de existir em checkbox.css, e vice-versa: o painel de
 * propriedades é gerado a partir desta lista.
 */
export const evoCheckboxMeta: EvoComponentMeta = {
  id: 'checkbox',
  label: 'Checkbox',
  category: 'Formulário',
  tags: ['caixa', 'verificação', 'marcar', 'opção', 'indeterminado', 'formulário'],
  sizes: ['sm', 'md', 'lg'],
  tokens: [
    {
      name: 'checkbox-size',
      label: 'Tamanho da caixa',
      type: 'length',
      min: 12,
      max: 40,
      unit: 'px',
      hint: '20px por omissão (16px em sm, 24px em lg). Um valor global aplica-se a todos os tamanhos.',
    },
    {
      name: 'checkbox-radius',
      label: 'Raio da caixa',
      type: 'length',
      min: 0,
      max: 20,
      unit: 'px',
      fallback: '--evo-radius-sm',
    },
    {
      name: 'checkbox-border-color',
      label: 'Cor da borda',
      type: 'color',
      fallback: '--evo-color-border-strong',
    },
    {
      name: 'checkbox-border-width',
      label: 'Espessura da borda',
      type: 'length',
      min: 0,
      max: 4,
      unit: 'px',
      fallback: '--evo-border-width',
    },
    {
      name: 'checkbox-bg',
      label: 'Fundo (desmarcada)',
      type: 'color',
      fallback: '--evo-color-surface',
    },
    {
      name: 'checkbox-bg-checked',
      label: 'Fundo (marcada)',
      type: 'color',
      fallback: '--evo-color-primary',
      hint: 'Aplica-se também ao estado indeterminado.',
    },
    {
      name: 'checkbox-mark-color',
      label: 'Cor da marca',
      type: 'color',
      fallback: '--evo-color-on-primary',
    },
    {
      name: 'checkbox-mark-size',
      label: 'Tamanho da marca',
      type: 'length',
      min: 40,
      max: 100,
      unit: '%',
      hint: 'Proporção da caixa (75% por omissão).',
    },
    {
      name: 'checkbox-label-gap',
      label: 'Espaço caixa–rótulo',
      type: 'length',
      min: 0,
      max: 24,
      unit: 'px',
      fallback: '--evo-space-sm',
    },
    {
      name: 'checkbox-label-color',
      label: 'Cor do rótulo',
      type: 'color',
      fallback: '--evo-color-on-surface',
    },
    {
      name: 'checkbox-disabled-opacity',
      label: 'Opacidade (desactivada)',
      type: 'number',
      min: 0,
      max: 1,
      step: 0.05,
      hint: '0.5 por omissão.',
    },
  ],
};
