import { EvoComponentMeta } from '@evolium-kit/toolkit/core';

/**
 * Metadados para o Theme Studio.
 *
 * Cada token aqui tem de existir em radio.css, e vice-versa: o painel de
 * propriedades é gerado a partir desta lista. A forma (tamanho, borda, cores,
 * espaço) herda dos `--evo-checkbox-*`, para os dois ficarem iguais até alguém
 * decidir o contrário.
 */
export const evoRadioMeta: EvoComponentMeta = {
  id: 'radio',
  label: 'Radio',
  category: 'Formulário',
  tags: ['escolha', 'opção', 'grupo', 'radiogroup', 'cartão', 'formulário'],
  sizes: ['sm', 'md', 'lg'],
  tokens: [
    {
      name: 'radio-size',
      label: 'Tamanho do círculo',
      type: 'length',
      min: 12,
      max: 40,
      unit: 'px',
      fallback: '--evo-checkbox-size',
      hint: '20px por omissão (16px em sm, 24px em lg). Um valor global aplica-se a todos os tamanhos.',
    },
    {
      name: 'radio-border-color',
      label: 'Cor da borda',
      type: 'color',
      fallback: '--evo-checkbox-border-color',
    },
    {
      name: 'radio-border-width',
      label: 'Espessura da borda',
      type: 'length',
      min: 0,
      max: 4,
      unit: 'px',
      fallback: '--evo-checkbox-border-width',
    },
    {
      name: 'radio-bg',
      label: 'Fundo (não escolhido)',
      type: 'color',
      fallback: '--evo-checkbox-bg',
    },
    {
      name: 'radio-bg-checked',
      label: 'Fundo (escolhido)',
      type: 'color',
      fallback: '--evo-checkbox-bg-checked',
    },
    {
      name: 'radio-dot-color',
      label: 'Cor do ponto',
      type: 'color',
      fallback: '--evo-checkbox-mark-color',
    },
    {
      name: 'radio-dot-size',
      label: 'Tamanho do ponto',
      type: 'length',
      min: 20,
      max: 80,
      unit: '%',
      hint: 'Proporção do círculo (40% por omissão).',
    },
    {
      name: 'radio-gap',
      label: 'Espaço círculo–rótulo',
      type: 'length',
      min: 0,
      max: 24,
      unit: 'px',
      fallback: '--evo-checkbox-label-gap',
    },
    {
      name: 'radio-card-padding',
      label: 'Cartão: espaço interior',
      type: 'length',
      min: 0,
      max: 40,
      unit: 'px',
      fallback: '--evo-space-md',
      hint: 'Só com `card`.',
    },
    {
      name: 'radio-card-radius',
      label: 'Cartão: raio',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-radius-md',
    },
    {
      name: 'radio-card-border-color',
      label: 'Cartão: cor da borda',
      type: 'color',
      fallback: '--evo-color-border',
    },
    {
      name: 'radio-card-border-color-checked',
      label: 'Cartão: borda (escolhido)',
      type: 'color',
      fallback: '--evo-color-primary',
    },
    {
      name: 'radio-card-bg-checked',
      label: 'Cartão: fundo (escolhido)',
      type: 'color',
      fallback: '--evo-color-primary-soft',
    },
  ],
};
