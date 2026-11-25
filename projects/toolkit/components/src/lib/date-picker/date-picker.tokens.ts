import { EvoComponentMeta } from '@evolium-kit/toolkit/core';

/**
 * Metadados para o Theme Studio.
 *
 * Cada token aqui tem de existir em date-picker.css, e vice-versa: o painel de
 * propriedades é gerado a partir desta lista. A caixa de texto (`evo-text-field`) e os
 * botões (`evoButton`) têm os seus tokens; aqui só o painel. Onde há equivalente no
 * `evo-select`, herda dele (date-picker → select → semântico).
 */
export const evoDatePickerMeta: EvoComponentMeta = {
  id: 'date-picker',
  label: 'Date Picker',
  category: 'Formulário',
  tags: ['data', 'calendário', 'dia', 'mês', 'ano', 'datepicker', 'máscara', 'formulário'],
  sizes: ['sm', 'md', 'lg'],
  tokens: [
    // ------------------------------------------------------------ painel
    {
      name: 'date-picker-panel-bg',
      label: 'Painel: fundo',
      type: 'color',
      fallback: '--evo-select-panel-bg',
    },
    {
      name: 'date-picker-panel-border-color',
      label: 'Painel: cor da borda',
      type: 'color',
      fallback: '--evo-select-panel-border-color',
    },
    {
      name: 'date-picker-panel-radius',
      label: 'Painel: raio',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-select-panel-radius',
    },
    {
      name: 'date-picker-panel-shadow',
      label: 'Painel: sombra',
      type: 'shadow',
      fallback: '--evo-select-panel-shadow',
    },
    {
      name: 'date-picker-panel-width',
      label: 'Painel: largura',
      type: 'length',
      min: 200,
      max: 480,
      unit: 'px',
      hint: 'Por omissão 7 colunas de dias mais o espaço interior.',
    },
    {
      name: 'date-picker-panel-padding',
      label: 'Painel: espaço interior',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-space-sm',
    },
    {
      name: 'date-picker-panel-offset',
      label: 'Painel: folga ao campo',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-select-panel-offset',
    },
    {
      name: 'date-picker-header-height',
      label: 'Cabeçalho: altura',
      type: 'length',
      min: 24,
      max: 64,
      unit: 'px',
      hint: '36px por omissão. Navegação e rótulo do mês/ano.',
    },
    // -------------------------------------------------------------- dias
    {
      name: 'date-picker-day-size',
      label: 'Dia: tamanho da célula',
      type: 'length',
      min: 24,
      max: 64,
      unit: 'px',
      hint: '40px por omissão (altura; a largura divide o painel por 7). Também serve às células de mês e ano.',
    },
    {
      name: 'date-picker-day-radius',
      label: 'Dia: raio',
      type: 'length',
      min: 0,
      max: 32,
      unit: 'px',
      fallback: '--evo-radius-sm',
    },
    {
      name: 'date-picker-day-selected-bg',
      label: 'Dia seleccionado: fundo',
      type: 'color',
      fallback: '--evo-select-option-selected-bg',
    },
    {
      name: 'date-picker-day-selected-fg',
      label: 'Dia seleccionado: texto',
      type: 'color',
      fallback: '--evo-select-option-selected-fg',
    },
    {
      name: 'date-picker-day-hover-bg',
      label: 'Dia: fundo ao passar o rato',
      type: 'color',
      fallback: '--evo-select-option-hover-bg',
    },
    {
      name: 'date-picker-day-today-border-color',
      label: 'Hoje: cor da borda',
      type: 'color',
      fallback: '--evo-color-primary',
    },
    {
      name: 'date-picker-day-outside-fg',
      label: 'Dia de outro mês: texto',
      type: 'color',
      fallback: '--evo-color-on-surface-muted',
    },
    {
      name: 'date-picker-day-disabled-fg',
      label: 'Dia bloqueado: texto',
      type: 'color',
      fallback: '--evo-color-on-surface-muted',
    },
    {
      name: 'date-picker-day-disabled-opacity',
      label: 'Dia bloqueado: opacidade',
      type: 'number',
      min: 0,
      max: 1,
      step: 0.05,
      hint: '0.45 por omissão.',
    },
    // ------------------------------------------------------------- texto
    {
      name: 'date-picker-weekday-fg',
      label: 'Dias da semana: cor',
      type: 'color',
      fallback: '--evo-color-on-surface-muted',
    },
    {
      name: 'date-picker-weekday-font-weight',
      label: 'Dias da semana: peso',
      type: 'number',
      min: 100,
      max: 900,
      step: 100,
      hint: '600 por omissão.',
    },
    {
      name: 'date-picker-label-fg',
      label: 'Rótulo do mês/ano: cor',
      type: 'color',
      fallback: '--evo-color-on-surface',
    },
    {
      name: 'date-picker-label-font-weight',
      label: 'Rótulo do mês/ano: peso',
      type: 'number',
      min: 100,
      max: 900,
      step: 100,
      hint: '600 por omissão.',
    },
    {
      name: 'date-picker-week-number-fg',
      label: 'Número da semana: cor',
      type: 'color',
      fallback: '--evo-color-on-surface-muted',
      hint: 'Só com `weekNumbers`.',
    },
    {
      name: 'date-picker-transition-duration',
      label: 'Movimento: duração',
      type: 'number',
      min: 0,
      max: 1000,
      step: 10,
      unit: 'ms',
      fallback: '--evo-duration-fast',
      hint: 'Fundo dos dias e do rótulo ao passar o rato.',
    },
  ],
};
