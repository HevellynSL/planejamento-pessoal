// ============================================================
// projection.ts — Motor de cálculo da projeção (rollover)
//
// Regra:
// Saldo Final do Mês = Saldo Final do Mês Anterior
//                    + Receitas do Mês
//                    - Dívidas Recorrentes (só as ativas no mês)
//                    - Dívidas Extras do Mês
//
// O cálculo começa no mês em que o saldo inicial foi informado
// (mesReferencia). Assim, com o passar dos meses, o que sobrou em
// cada mês vai se acumulando no caixa automaticamente.
// Ex.: sobrou 1.000 em novembro e 100 em dezembro → caixa = 1.100.
//
// Gastos do mês (Mercado, Farmácia...) por categoria:
// - meses que já passaram → o que foi gasto de verdade
// - mês atual             → o maior entre o gasto real e o orçamento
//                           (o mês ainda não acabou)
// - meses futuros         → o orçamento (estimativa)
//
// Mês de referência (quando o caixa foi informado):
// o que já estava dentro do caixa (salário já recebido, aluguel
// já pago, gastos já feitos) NÃO é contado de novo.
// ============================================================

import {
  DadosFinanceiros,
  DividaExtra,
  DividaRecorrente,
  ItemDoMes,
  MesAno,
  MesFechado,
  ProjecaoMes,
  Receita,
} from './types';

/** Quantos meses a projeção mostra (mês atual + 11 seguintes). */
export const MESES_PROJECAO = 12;

const NOMES_MESES = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
];

// ------------------------------------------------------------
// Funções auxiliares de dinheiro
// ------------------------------------------------------------

/** Arredonda para 2 casas decimais (evita erros como 0.1 + 0.2 = 0.30000000004). */
export function arredondar(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** Soma uma lista de valores já arredondando o resultado. */
export function somar(valores: number[]): number {
  return arredondar(valores.reduce((total, v) => total + v, 0));
}

// ------------------------------------------------------------
// Funções auxiliares de mês/ano ("AAAA-MM")
// ------------------------------------------------------------

/** Monta um MesAno a partir de ano e mês (mês de 1 a 12). */
export function criarMesAno(ano: number, mes: number): MesAno {
  return `${ano}-${String(mes).padStart(2, '0')}`;
}

/** Separa "2026-11" em { ano: 2026, mes: 11 }. */
export function separarMesAno(mesAno: MesAno): { ano: number; mes: number } {
  const [ano, mes] = mesAno.split('-').map(Number);
  return { ano, mes };
}

/** Retorna o mês atual no formato "AAAA-MM". */
export function mesAnoAtual(data: Date = new Date()): MesAno {
  return criarMesAno(data.getFullYear(), data.getMonth() + 1);
}

/** Converte um MesAno em um número contínuo de meses (facilita as contas). */
function paraIndice(mesAno: MesAno): number {
  const { ano, mes } = separarMesAno(mesAno);
  return ano * 12 + (mes - 1);
}

/** Converte o número contínuo de volta para "AAAA-MM". */
function deIndice(indice: number): MesAno {
  return criarMesAno(Math.floor(indice / 12), (indice % 12) + 1);
}

/** Avança (ou volta, se negativo) uma quantidade de meses. Ex.: "2026-11" + 3 = "2027-02". */
export function somarMeses(mesAno: MesAno, quantidade: number): MesAno {
  return deIndice(paraIndice(mesAno) + quantidade);
}

/** Quantos meses existem de "de" até "ate". Ex.: "2026-11" até "2027-01" = 2. */
export function diferencaEmMeses(de: MesAno, ate: MesAno): number {
  return paraIndice(ate) - paraIndice(de);
}

/** Texto amigável para exibir: "2026-11" vira "nov/2026". */
export function rotuloMes(mesAno: MesAno): string {
  const { ano, mes } = separarMesAno(mesAno);
  return `${NOMES_MESES[mes - 1]}/${ano}`;
}

// ------------------------------------------------------------
// Regras de cada tipo de lançamento
// ------------------------------------------------------------

/**
 * O mês está dentro do período [mesInicio, mesFim]?
 * Sem mesInicio = desde sempre; sem mesFim = sem fim.
 */
export function dentroDoPeriodo(
  mesAno: MesAno,
  mesInicio?: MesAno,
  mesFim?: MesAno
): boolean {
  if (mesInicio && diferencaEmMeses(mesInicio, mesAno) < 0) return false;
  if (mesFim && diferencaEmMeses(mesAno, mesFim) < 0) return false;
  return true;
}

/**
 * A receita entra neste mês?
 * Fixa = todo mês dentro do período; pontual = só no mês escolhido.
 */
export function receitaEntraNoMes(receita: Receita, mesAno: MesAno): boolean {
  if (receita.tipo === 'fixa') {
    return dentroDoPeriodo(mesAno, receita.mesInicio, receita.mesFim);
  }
  return receita.mesAno === mesAno;
}

/** A dívida recorrente é cobrada neste mês? (respeita início e fim) */
export function recorrenteNoMes(divida: DividaRecorrente, mesAno: MesAno): boolean {
  return dentroDoPeriodo(mesAno, divida.mesInicio, divida.mesFim);
}

/**
 * Qual parcela da dívida extra cai neste mês?
 * Retorna o número da parcela (1, 2, 3...) ou null se não houver parcela no mês.
 */
export function parcelaNoMes(extra: DividaExtra, mesAno: MesAno): number | null {
  const distancia = diferencaEmMeses(extra.mesInicio, mesAno);
  if (distancia < 0 || distancia >= extra.totalParcelas) return null;
  return distancia + 1;
}

/** Valor total da compra (o informado, ou parcela × quantidade nos dados antigos). */
export function valorTotalDaExtra(extra: DividaExtra): number {
  return extra.valorTotal ?? arredondar(extra.valorParcela * extra.totalParcelas);
}

/**
 * Valor de uma parcela específica (1, 2, 3...).
 * A última parcela acerta os centavos para o total bater exato.
 * Ex.: 100 em 3x → 33,33 · 33,33 · 33,34
 */
export function valorDaParcela(extra: DividaExtra, numero: number): number {
  if (extra.valorTotal === undefined || numero < extra.totalParcelas) {
    return extra.valorParcela;
  }
  return arredondar(extra.valorTotal - extra.valorParcela * (extra.totalParcelas - 1));
}

/**
 * Divide o valor total em parcelas.
 * Retorna o valor das parcelas "normais" (a última acerta os centavos).
 */
export function calcularParcela(valorTotal: number, parcelas: number): number {
  if (parcelas <= 1) return arredondar(valorTotal);
  // Conta em centavos inteiros para não ter erro de arredondamento
  const totalEmCentavos = Math.round(valorTotal * 100);
  return Math.floor(totalEmCentavos / parcelas) / 100;
}

/** Total gasto de verdade numa categoria, num mês. */
export function totalGastoNoMes(
  dados: DadosFinanceiros,
  categoriaId: string,
  mesAno: MesAno
): number {
  return somar(
    dados.gastos
      .filter((g) => g.categoriaId === categoriaId && g.mesAno === mesAno)
      .map((g) => g.valor)
  );
}

/** Último mês em que a dívida extra tem parcela. */
export function mesFinalDaExtra(extra: DividaExtra): MesAno {
  return somarMeses(extra.mesInicio, extra.totalParcelas - 1);
}

/** A categoria já estava arquivada neste mês? */
export function categoriaArquivadaNoMes(
  categoria: { arquivadaEm?: MesAno },
  mesAno: MesAno
): boolean {
  return categoria.arquivadaEm !== undefined && diferencaEmMeses(categoria.arquivadaEm, mesAno) >= 0;
}

// ------------------------------------------------------------
// Cálculo de um mês
// ------------------------------------------------------------

/** Soma só os itens que NÃO estavam no caixa ainda. */
function somarItens(itens: ItemDoMes[]): number {
  return somar(itens.filter((i) => !i.jaNoCaixa).map((i) => i.valor));
}

/** Calcula entradas, saídas e saldo final de UM mês. */
export function calcularMes(
  dados: DadosFinanceiros,
  mesAno: MesAno,
  saldoAnterior: number,
  mesAtual: MesAno = mesAnoAtual()
): ProjecaoMes {
  // No mês em que o caixa foi informado, o que já estava nele não conta de novo
  const ehReferencia = mesAno === dados.mesReferencia;
  const jaNoCaixa = (id: string) => ehReferencia && dados.jaNoCaixa.includes(id);

  // Receitas que entram neste mês
  const itensReceitas: ItemDoMes[] = dados.receitas
    .filter((r) => receitaEntraNoMes(r, mesAno))
    .map((r) => ({
      id: r.id,
      descricao: r.descricao,
      valor: r.valor,
      jaNoCaixa: jaNoCaixa(r.id),
    }));

  // Dívidas recorrentes: as que estão ativas neste mês (início/fim)
  const itensRecorrentes: ItemDoMes[] = dados.recorrentes
    .filter((d) => recorrenteNoMes(d, mesAno))
    .map((d) => ({
      id: d.id,
      descricao: d.descricao,
      valor: d.valor,
      jaNoCaixa: jaNoCaixa(d.id),
    }));

  // Dívidas extras: só as que têm parcela neste mês
  const itensExtras: ItemDoMes[] = [];
  for (const extra of dados.extras) {
    const parcela = parcelaNoMes(extra, mesAno);
    if (parcela !== null) {
      itensExtras.push({
        id: extra.id,
        descricao: extra.descricao,
        valor: valorDaParcela(extra, parcela),
        parcela: `${parcela}/${extra.totalParcelas}`,
        jaNoCaixa: jaNoCaixa(extra.id),
      });
    }
  }

  // Gastos do mês, por categoria (real, estimado ou o maior dos dois)
  const posicao = diferencaEmMeses(mesAtual, mesAno); // <0 passado, 0 atual, >0 futuro
  const itensVariaveis: ItemDoMes[] = [];
  for (const cat of dados.categorias) {
    const real = totalGastoNoMes(dados, cat.id, mesAno);
    const arquivada = categoriaArquivadaNoMes(cat, mesAno);
    // Categoria arquivada: some dos meses seguintes (a não ser que tenha gasto lá)
    if (arquivada && real === 0) continue;

    let valor: number;
    let observacao: string;
    if (posicao < 0 || arquivada) {
      valor = real;
      observacao = 'real';
    } else if (posicao === 0) {
      valor = Math.max(real, cat.orcamento);
      observacao = real > cat.orcamento ? 'real (passou do orçamento)' : 'orçamento';
    } else {
      valor = cat.orcamento;
      observacao = 'estimado';
    }

    // O que já tinha sido gasto quando o caixa foi informado já saiu do banco
    const jaGasto = ehReferencia ? (dados.gastosJaNoCaixa[cat.id] ?? 0) : 0;
    if (jaGasto > 0) {
      valor = arredondar(Math.max(0, valor - jaGasto));
      observacao = `${observacao} · sem o que já estava no caixa`;
    }

    itensVariaveis.push({ id: cat.id, descricao: cat.nome, valor, observacao });
  }

  const entradas = somarItens(itensReceitas);
  const saidasRecorrentes = somarItens(itensRecorrentes);
  const saidasExtras = somarItens(itensExtras);
  const saidasVariaveis = somarItens(itensVariaveis);
  const sobraDoMes = arredondar(
    entradas - saidasRecorrentes - saidasExtras - saidasVariaveis
  );
  const saldoFinal = arredondar(saldoAnterior + sobraDoMes);

  return {
    mesAno,
    rotulo: rotuloMes(mesAno),
    saldoAnterior: arredondar(saldoAnterior),
    entradas,
    saidasRecorrentes,
    saidasExtras,
    saidasVariaveis,
    sobraDoMes,
    saldoFinal,
    itens: {
      receitas: itensReceitas,
      recorrentes: itensRecorrentes,
      extras: itensExtras,
      variaveis: itensVariaveis,
    },
  };
}

// ------------------------------------------------------------
// Projeção completa (12 meses)
// ------------------------------------------------------------

/**
 * Calcula mês a mês, do mês de referência (quando o caixa foi informado)
 * até o último mês pedido. O saldo final de cada mês vira o saldo
 * anterior do mês seguinte (rollover).
 * Devolve separado: os meses que já passaram e os de agora em diante.
 */
function calcularTudo(
  dados: DadosFinanceiros,
  mesInicial: MesAno,
  quantidade: number,
  mesAtual: MesAno
): { passados: ProjecaoMes[]; aPartirDoInicial: ProjecaoMes[] } {
  // Mês de partida do cálculo: o de referência, se for anterior ao mês inicial
  const referencia = dados.mesReferencia || mesInicial;
  const inicioCalculo =
    diferencaEmMeses(referencia, mesInicial) > 0 ? referencia : mesInicial;

  const ultimoMes = somarMeses(mesInicial, quantidade - 1);
  const totalMeses = diferencaEmMeses(inicioCalculo, ultimoMes) + 1;

  const passados: ProjecaoMes[] = [];
  const aPartirDoInicial: ProjecaoMes[] = [];
  let saldoAnterior = dados.saldoInicial;

  for (let i = 0; i < totalMeses; i++) {
    const mesAno = somarMeses(inicioCalculo, i);
    const mes = calcularMes(dados, mesAno, saldoAnterior, mesAtual);
    saldoAnterior = mes.saldoFinal; // rollover para o próximo mês

    if (diferencaEmMeses(mesInicial, mesAno) >= 0) {
      aPartirDoInicial.push(mes);
    } else {
      passados.push(mes);
    }
  }

  return { passados, aPartirDoInicial };
}

/**
 * Calcula a projeção mês a mês.
 * O cálculo começa no mês de referência (quando o saldo foi informado),
 * mas só devolve os meses a partir de "mesInicial" (padrão: mês atual).
 * Os meses que já passaram entram no caixa, mas não aparecem na lista.
 *
 * @param dados       Todos os lançamentos salvos
 * @param mesInicial  Primeiro mês a mostrar (padrão: mês atual)
 * @param quantidade  Quantos meses mostrar (padrão: 12)
 * @param mesAtual    Mês de hoje (decide o que é passado, atual ou futuro)
 */
export function calcularProjecao(
  dados: DadosFinanceiros,
  mesInicial: MesAno = mesAnoAtual(),
  quantidade: number = MESES_PROJECAO,
  mesAtual: MesAno = mesAnoAtual()
): ProjecaoMes[] {
  return calcularTudo(dados, mesInicial, quantidade, mesAtual).aPartirDoInicial;
}

/**
 * Meses que já terminaram e ainda entram na conta do caixa
 * (do mês de referência até o mês passado). Usado no histórico.
 */
export function calcularMesesPassados(
  dados: DadosFinanceiros,
  mesAtual: MesAno = mesAnoAtual()
): ProjecaoMes[] {
  return calcularTudo(dados, mesAtual, 1, mesAtual).passados;
}

// ------------------------------------------------------------
// Histórico (meses fechados)
// ------------------------------------------------------------

/**
 * Atualiza o histórico com a "foto" dos meses que já terminaram.
 * - Meses que ainda entram na conta do caixa: a foto é refeita
 *   (assim um gasto lançado atrasado aparece no histórico).
 * - Meses mais antigos que o caixa informado: ficam como estão (fechados).
 * Retorna o MESMO histórico se nada mudou (evita salvar à toa).
 */
export function atualizarHistorico(
  dados: DadosFinanceiros,
  mesAtual: MesAno = mesAnoAtual()
): MesFechado[] {
  const passados = calcularMesesPassados(dados, mesAtual);
  if (passados.length === 0) return dados.historico;

  const porMes = new Map(dados.historico.map((m) => [m.mesAno, m]));
  let mudou = false;

  for (const mes of passados) {
    const antigo = porMes.get(mes.mesAno);
    if (antigo) {
      // Compara sem a data de atualização
      const { atualizadoEm: _data, ...semData } = antigo;
      if (JSON.stringify(semData) === JSON.stringify(mes)) continue;
    }
    porMes.set(mes.mesAno, { ...mes, atualizadoEm: new Date().toISOString() });
    mudou = true;
  }

  if (!mudou) return dados.historico;
  return [...porMes.values()].sort((a, b) => diferencaEmMeses(b.mesAno, a.mesAno));
}

/** O mês do histórico já está fechado (não muda mais)? */
export function mesEstaFechado(dados: DadosFinanceiros, mesAno: MesAno): boolean {
  return diferencaEmMeses(mesAno, dados.mesReferencia) > 0;
}

// ------------------------------------------------------------
// Caixa "vivo" do mês atual
// ------------------------------------------------------------

/** Como o caixa do mês atual está agora, depois do que você marcou. */
export interface CaixaAgora {
  /** Caixa no início do mês (o informado, ou o que sobrou do mês anterior). */
  base: number;
  /** Caixa agora = base + recebidos − pagos − gastos. */
  caixa: number;
  /** Receitas marcadas como recebidas depois que o caixa foi informado. */
  recebidos: number;
  /** Contas (fixas e extras) marcadas como pagas depois do caixa informado. */
  pagos: number;
  /** Gastos do mês lançados depois do caixa informado. */
  gastos: number;
  /** O que já estava dentro do caixa quando ele foi informado. */
  jaNoCaixaEntradas: number;
  jaNoCaixaSaidas: number;
  /** O que ainda falta acontecer no mês. */
  aindaEntrar: number;
  aindaSair: number;
  /** Itens que ainda vão sair (nem pagos, nem já no caixa). */
  pendentes: {
    recorrentes: ItemDoMes[];
    extras: ItemDoMes[];
    /** Quanto ainda pode sair em gastos do mês (orçamento que sobra). */
    variaveis: number;
  };
  /** true se algo já foi recebido, pago ou gasto (mostra "ainda vai..."). */
  temMovimento: boolean;
}

/**
 * Calcula o caixa de AGORA a partir do mês atual da projeção.
 * - Marcar uma conta como paga → o caixa diminui
 * - Marcar uma receita como recebida → o caixa aumenta
 * - Lançar um gasto do mês → o caixa diminui
 * O "caixa no fim do mês" não muda: o que sai de "ainda vai sair"
 * entra no caixa, sem contar duas vezes.
 */
export function calcularCaixaAgora(dados: DadosFinanceiros, mes: ProjecaoMes): CaixaAgora {
  const marcado = (id: string) => dados.pagos.includes(`${id}@${mes.mesAno}`);
  const ehReferencia = mes.mesAno === dados.mesReferencia;

  // Separa: já no caixa / marcado agora / ainda pendente
  const separar = (lista: ItemDoMes[]) => ({
    jaNoCaixa: lista.filter((i) => i.jaNoCaixa),
    marcados: lista.filter((i) => !i.jaNoCaixa && marcado(i.id)),
    pendentes: lista.filter((i) => !i.jaNoCaixa && !marcado(i.id)),
  });
  const receitas = separar(mes.itens.receitas);
  const recorrentes = separar(mes.itens.recorrentes);
  const extras = separar(mes.itens.extras);

  // Gastos do mês: o que foi gasto depois do caixa informado e o que ainda pode sair
  let gastos = 0;
  let variaveisPendentes = 0;
  for (const item of mes.itens.variaveis) {
    const real = totalGastoNoMes(dados, item.id, mes.mesAno);
    const jaGasto = ehReferencia ? (dados.gastosJaNoCaixa[item.id] ?? 0) : 0;
    const gastoNovo = Math.max(0, real - jaGasto);
    gastos += gastoNovo;
    variaveisPendentes += Math.max(0, item.valor - gastoNovo);
  }

  const recebidos = somar(receitas.marcados.map((i) => i.valor));
  const pagos = somar([...recorrentes.marcados, ...extras.marcados].map((i) => i.valor));
  gastos = arredondar(gastos);

  const gastosJaNoCaixa = ehReferencia
    ? somar(Object.values(dados.gastosJaNoCaixa))
    : 0;

  return {
    base: mes.saldoAnterior,
    caixa: arredondar(mes.saldoAnterior + recebidos - pagos - gastos),
    recebidos,
    pagos,
    gastos,
    jaNoCaixaEntradas: somar(receitas.jaNoCaixa.map((i) => i.valor)),
    jaNoCaixaSaidas: arredondar(
      somar([...recorrentes.jaNoCaixa, ...extras.jaNoCaixa].map((i) => i.valor)) +
        gastosJaNoCaixa
    ),
    aindaEntrar: somar(receitas.pendentes.map((i) => i.valor)),
    aindaSair: arredondar(
      somar([...recorrentes.pendentes, ...extras.pendentes].map((i) => i.valor)) +
        variaveisPendentes
    ),
    pendentes: {
      recorrentes: recorrentes.pendentes,
      extras: extras.pendentes,
      variaveis: arredondar(variaveisPendentes),
    },
    temMovimento: recebidos > 0 || pagos > 0 || gastos > 0,
  };
}

/**
 * Valor de um lançamento num mês e se é entrada (receita) ou saída.
 * Devolve null se o lançamento não existe ou não acontece naquele mês.
 */
export function valorDoLancamentoNoMes(
  dados: DadosFinanceiros,
  id: string,
  mesAno: MesAno
): { valor: number; entrada: boolean } | null {
  const receita = dados.receitas.find((r) => r.id === id);
  if (receita) {
    return receitaEntraNoMes(receita, mesAno) ? { valor: receita.valor, entrada: true } : null;
  }
  const recorrente = dados.recorrentes.find((d) => d.id === id);
  if (recorrente) {
    return recorrenteNoMes(recorrente, mesAno) ? { valor: recorrente.valor, entrada: false } : null;
  }
  const extra = dados.extras.find((e) => e.id === id);
  if (extra) {
    const parcela = parcelaNoMes(extra, mesAno);
    return parcela === null ? null : { valor: valorDaParcela(extra, parcela), entrada: false };
  }
  return null;
}