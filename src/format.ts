// ============================================================
// format.ts — Formatação de valores na moeda escolhida e leitura
// do que o usuário digita nos campos de valor.
//
// Todas as moedas usam o mesmo padrão de números:
// ponto para milhar e vírgula para decimal (ex.: 1.234,56).
// Só muda o símbolo e a posição dele.
// ============================================================

import { CodigoMoeda } from './types';

/** Informações de exibição de cada moeda. */
export interface InfoMoeda {
  codigo: CodigoMoeda;
  nome: string;
  simbolo: string;
  /** "antes" = R$ 10,00 | "depois" = 10,00 € */
  posicao: 'antes' | 'depois';
}

/** Lista de moedas disponíveis (na ordem em que aparecem na tela). */
export const MOEDAS: Record<CodigoMoeda, InfoMoeda> = {
  EUR: { codigo: 'EUR', nome: 'Euro', simbolo: '€', posicao: 'depois' },
  BRL: { codigo: 'BRL', nome: 'Real', simbolo: 'R$', posicao: 'antes' },
  USD: { codigo: 'USD', nome: 'Dólar americano', simbolo: 'US$', posicao: 'antes' },
  CHF: { codigo: 'CHF', nome: 'Franco suíço', simbolo: 'CHF', posicao: 'antes' },
  GBP: { codigo: 'GBP', nome: 'Libra esterlina', simbolo: '£', posicao: 'antes' },
};

/** Lista pronta para montar um seletor de moedas. */
export const LISTA_MOEDAS: InfoMoeda[] = Object.values(MOEDAS);

/**
 * Formata só o número, sem símbolo.
 * Ex.: 1234.5 → "1.234,50"
 */
export function formatarNumero(valor: number): string {
  const centavosTotais = Math.round(Math.abs(valor) * 100);
  const negativo = valor < 0 && centavosTotais > 0; // evita "-0,00"

  const parteInteira = Math.floor(centavosTotais / 100);
  const centavos = String(centavosTotais % 100).padStart(2, '0');

  // Coloca ponto a cada 3 dígitos: 1234567 → "1.234.567"
  const inteiroComPontos = String(parteInteira).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    '.'
  );

  return `${negativo ? '-' : ''}${inteiroComPontos},${centavos}`;
}

/**
 * Formata um valor com o símbolo da moeda escolhida.
 * Ex.: formatarMoeda(1234.5, 'BRL') → "R$ 1.234,50"
 *      formatarMoeda(1234.5, 'EUR') → "1.234,50 €"
 *      formatarMoeda(-89.9, 'USD')  → "-US$ 89,90"
 */
export function formatarMoeda(valor: number, moeda: CodigoMoeda): string {
  const info = MOEDAS[moeda];
  const numero = formatarNumero(Math.abs(valor));
  const negativo = formatarNumero(valor).startsWith('-');

  const texto =
    info.posicao === 'antes'
      ? `${info.simbolo} ${numero}`
      : `${numero} ${info.simbolo}`;

  return negativo ? `-${texto}` : texto;
}

/**
 * Converte o texto digitado em número.
 * Aceita: "1.234,56", "1234,56", "1234.56", "R$ 1.234,56", "50 €", "50".
 * Retorna null se o texto não for um valor válido.
 */
export function converterTextoParaNumero(texto: string): number | null {
  // Remove tudo que não for número, ponto, vírgula ou sinal de menos
  let limpo = texto.replace(/[^\d.,-]/g, '');
  if (limpo === '') return null;

  if (limpo.includes(',')) {
    // Pontos são milhar, vírgula é decimal
    limpo = limpo.replace(/\./g, '').replace(',', '.');
  } else {
    // Sem vírgula: "12.50" é decimal; "1.234" ou "1.234.567" é milhar
    const partes = limpo.split('.');
    const ehDecimal = partes.length === 2 && partes[1].length <= 2;
    if (!ehDecimal) {
      limpo = limpo.replace(/\./g, '');
    }
  }

  if (!/^-?\d+(\.\d+)?$/.test(limpo)) return null;

  const numero = Number(limpo);
  if (!Number.isFinite(numero)) return null;

  return Math.round(numero * 100) / 100;
}

/**
 * Máscara para usar no campo de valor enquanto a pessoa digita.
 * Considera só os números digitados, sempre com 2 casas decimais.
 * Ex.: "5"      → "0,05"
 *      "123"    → "1,23"
 *      "123456" → "1.234,56"
 */
export function aplicarMascaraValor(texto: string): string {
  const apenasDigitos = texto.replace(/\D/g, '');
  if (apenasDigitos === '') return '';

  return formatarNumero(Number(apenasDigitos) / 100);
}