// ============================================================
// types.ts — Tipos de dados do app "Planejamento Pessoal"
// ============================================================

/**
 * Mês/ano no formato "AAAA-MM" (ex.: "2026-11").
 * Usamos texto em vez de Date para evitar problemas de fuso horário
 * e para facilitar salvar no AsyncStorage.
 */
export type MesAno = string;

/** Tipo de receita: "fixa" repete todo mês; "pontual" entra só no mês escolhido. */
export type TipoReceita = 'fixa' | 'pontual';

/** Uma entrada de dinheiro (salário, freelance, venda, etc.). */
export interface Receita {
  id: string;
  descricao: string;
  valor: number;
  tipo: TipoReceita;
  /** Obrigatório quando tipo = "pontual". Ignorado quando tipo = "fixa". */
  mesAno?: MesAno;
  /** Só receita fixa: primeiro mês em que entra (vazio = desde sempre). */
  mesInicio?: MesAno;
  /** Só receita fixa: último mês em que entra (vazio = sem fim). */
  mesFim?: MesAno;
  /** Data de criação (ISO), útil para ordenar a lista. */
  criadoEm: string;
}

/** Gasto fixo que se repete todos os meses (aluguel, internet, academia...). */
export interface DividaRecorrente {
  id: string;
  descricao: string;
  valor: number;
  /** Primeiro mês em que é cobrada (vazio = desde sempre). */
  mesInicio?: MesAno;
  /** Último mês em que é cobrada (vazio = sem fim). Ex.: academia até junho. */
  mesFim?: MesAno;
  criadoEm: string;
}

/**
 * Gasto único ou parcelado.
 * - Compra única: totalParcelas = 1
 * - Parcelado: totalParcelas = N (ex.: 6), começando em mesInicio
 */
export interface DividaExtra {
  id: string;
  descricao: string;
  /** Valor de cada parcela (a última pode ter alguns centavos de diferença). */
  valorParcela: number;
  /**
   * Valor total da compra. Quando existe, a ÚLTIMA parcela acerta os centavos
   * para o total bater exato. Ex.: 100 em 3x = 33,33 + 33,33 + 33,34.
   */
  valorTotal?: number;
  mesInicio: MesAno;
  totalParcelas: number;
  criadoEm: string;
}

/**
 * Categoria de gasto variável, com um orçamento mensal estimado.
 * Ex.: "Mercado" com orçamento de 400 por mês.
 */
export interface CategoriaGasto {
  id: string;
  nome: string;
  /** Quanto você estima gastar por mês nesta categoria. */
  orcamento: number;
  /**
   * Mês em que a categoria foi arquivada. A partir dele o orçamento
   * deixa de contar, mas os gastos dos meses anteriores continuam no
   * histórico (assim o caixa dos meses passados não muda).
   */
  arquivadaEm?: MesAno;
  criadoEm: string;
}

/**
 * Um gasto do dia a dia (ex.: 52,30 no Lidl), lançado num mês.
 * Vale só para aquele mês; no mês seguinte começa do zero.
 */
export interface GastoVariavel {
  id: string;
  categoriaId: string;
  /** Opcional: "Lidl", "Farmácia do bairro"... */
  descricao: string;
  valor: number;
  mesAno: MesAno;
  criadoEm: string;
}

/** Moedas disponíveis no app (código internacional ISO). */
export type CodigoMoeda = 'EUR' | 'BRL' | 'USD' | 'CHF' | 'GBP';

/** Dados financeiros de um planejamento. */
export interface DadosFinanceiros {
  /** Moeda usada em todo o app. Pode ser trocada a qualquer momento. */
  moeda: CodigoMoeda;
  /** Dinheiro em caixa informado pelo usuário (ponto de partida). */
  saldoInicial: number;
  /**
   * Mês em que o saldo inicial foi informado ("AAAA-MM").
   * A partir dele, o que sobra de cada mês vai se acumulando
   * automaticamente, mesmo com o passar do tempo.
   */
  mesReferencia: MesAno;
  receitas: Receita[];
  recorrentes: DividaRecorrente[];
  extras: DividaExtra[];
  /** Categorias de gastos variáveis (Mercado, Farmácia...) com orçamento. */
  categorias: CategoriaGasto[];
  /** Gastos variáveis lançados mês a mês. */
  gastos: GastoVariavel[];
  /**
   * Lançamentos marcados como pagos (ou recebidos), mês a mês.
   * Cada marcação é um texto "idDoLançamento@AAAA-MM".
   * Ex.: "m3x9k2-4f7a@2026-11" = pago em novembro de 2026.
   */
  pagos: string[];
  /**
   * O que já estava dentro do caixa quando ele foi informado.
   * Ex.: você digitou o saldo do banco depois de receber o salário
   * e pagar o aluguel. Esses ids NÃO são contados de novo
   * no mês de referência (evita contar duas vezes).
   */
  jaNoCaixa: string[];
  /**
   * Quanto já tinha sido gasto em cada categoria (no mês de referência)
   * quando o caixa foi informado. Ex.: { "idMercado": 180 }.
   * Esse valor já saiu do banco, então não é descontado de novo.
   */
  gastosJaNoCaixa: Record<string, number>;
  /**
   * Histórico: uma "foto" de cada mês que já terminou
   * (quanto entrou, quanto saiu, os itens e o saldo final).
   * Fica guardado mesmo se você atualizar o caixa depois.
   */
  historico: MesFechado[];
}

/**
 * Um planejamento separado (ex.: "Meu planejamento" em €,
 * "Planejamento 2 " em R$). Cada um tem moeda, caixa e lançamentos próprios.
 */
export interface Planejamento extends DadosFinanceiros {
  id: string;
  nome: string;
}

/** Tudo o que fica salvo no celular: a lista de planejamentos e qual está aberto. */
export interface EstadoApp {
  planejamentos: Planejamento[];
  /** id do planejamento que está aberto nas telas. */
  ativoId: string;
}

/** Um item que aparece no detalhamento de um mês (Linha do Tempo). */
export interface ItemDoMes {
  id: string;
  descricao: string;
  valor: number;
  /** Só para dívidas extras: ex. "3/6". */
  parcela?: string;
  /** Só para gastos do mês: texto extra, ex. "real" ou "estimado". */
  observacao?: string;
  /** true = já estava no caixa quando ele foi informado (não entra no total). */
  jaNoCaixa?: boolean;
}

/** Resultado do cálculo de UM mês da projeção. */
export interface ProjecaoMes {
  mesAno: MesAno;
  /** Texto pronto para exibir, ex.: "nov/2026". */
  rotulo: string;
  saldoAnterior: number;
  entradas: number;
  saidasRecorrentes: number;
  saidasExtras: number;
  /**
   * Gastos variáveis do mês (Mercado, Farmácia...):
   * - meses que já passaram: o que foi gasto de verdade
   * - mês atual: o maior entre o gasto real e o orçamento
   * - meses futuros: o orçamento (estimativa)
   */
  saidasVariaveis: number;
  /** Quanto sobrou SÓ neste mês: entradas - saídas (pode ser negativo). */
  sobraDoMes: number;
  /** Caixa acumulado no fim do mês: saldoAnterior + sobraDoMes */
  saldoFinal: number;
  /** Itens que compõem cada total (para a tela Linha do Tempo). */
  itens: {
    receitas: ItemDoMes[];
    recorrentes: ItemDoMes[];
    extras: ItemDoMes[];
    variaveis: ItemDoMes[];
  };
}

/**
 * Um mês que já terminou, guardado no histórico.
 * Enquanto o mês ainda entra na conta do caixa, a foto é atualizada
 * (ex.: você lançou um gasto atrasado). Depois que você atualiza o
 * caixa num mês seguinte, ela fica congelada ("fechada").
 */
export interface MesFechado extends ProjecaoMes {
  /** Quando a foto foi tirada/atualizada pela última vez (ISO). */
  atualizadoEm: string;
}

/** Estado inicial vazio (usado na primeira vez que o app abre). */
export const DADOS_VAZIOS: DadosFinanceiros = {
  moeda: 'EUR',
  saldoInicial: 0,
  mesReferencia: '', // vazio = usa o mês atual
  receitas: [],
  recorrentes: [],
  extras: [],
  categorias: [],
  gastos: [],
  pagos: [],
  jaNoCaixa: [],
  gastosJaNoCaixa: {},
  historico: [],
};