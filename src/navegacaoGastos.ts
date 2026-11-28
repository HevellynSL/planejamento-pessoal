// ============================================================
// navegacaoGastos.ts — "Recado" entre a Linha do Tempo e a aba Gastos
//
// Quando você toca em "Gastos do mês ›" na Linha do Tempo, ela deixa
// aqui um recado com o mês (ex.: "2026-12") e muda para a aba Gastos.
// A aba Gastos lê o recado e abre já naquele mês.
//
// (A barra de abas não leva parâmetros junto ao trocar de aba,
// por isso o recado fica guardado aqui, fora das telas.)
// ============================================================

import { useSyncExternalStore } from 'react';

import { MesAno } from './types';

/** O último pedido feito. "vez" muda a cada toque (para funcionar no mesmo mês). */
export interface PedidoMesGastos {
  mes: MesAno;
  vez: number;
}

let pedidoAtual: PedidoMesGastos | null = null;
const ouvintes = new Set<() => void>();

/** Linha do Tempo: "abra a aba Gastos neste mês". */
export function pedirMesDosGastos(mes: MesAno): void {
  pedidoAtual = { mes, vez: Date.now() };
  ouvintes.forEach((avisar) => avisar());
}

function ouvir(avisar: () => void): () => void {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

/** Aba Gastos: lê o último pedido (null se ninguém pediu). */
export function usePedidoMesDosGastos(): PedidoMesGastos | null {
  return useSyncExternalStore(
    ouvir,
    () => pedidoAtual,
    () => pedidoAtual
  );
}