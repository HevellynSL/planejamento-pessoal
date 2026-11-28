// ============================================================
// storage.ts — Salvar e carregar os dados no celular
// (AsyncStorage: armazenamento local, funciona sem internet)
// ============================================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { mesAnoAtual } from './projection';
import {
  CategoriaGasto,
  CodigoMoeda,
  DADOS_VAZIOS,
  DadosFinanceiros,
  DividaExtra,
  DividaRecorrente,
  EstadoApp,
  GastoVariavel,
  ItemDoMes,
  MesAno,
  MesFechado,
  Planejamento,
  Receita,
} from './types';

/** Chave nova: vários planejamentos. */
const CHAVE_ESTADO = '@planejamento-pessoal/estado-v2';
/** Chave antiga: um planejamento só (usada para migrar os dados antigos). */
const CHAVE_ANTIGA = '@planejamento-pessoal/dados';

/**
 * Gera um identificador único.
 * Ex.: "m3x9k2-4f7a"
 */
export function gerarId(): string {
  const tempo = Date.now().toString(36);
  const aleatorio = Math.random().toString(36).slice(2, 6);
  return `${tempo}-${aleatorio}`;
}

/** Dados vazios, com o caixa começando a contar no mês atual. */
export function dadosNovos(): DadosFinanceiros {
  return { ...DADOS_VAZIOS, mesReferencia: mesAnoAtual() };
}

/** Cria um planejamento novo e vazio. */
export function novoPlanejamento(nome: string, moeda: CodigoMoeda): Planejamento {
  return { ...dadosNovos(), id: gerarId(), nome, moeda };
}

// ------------------------------------------------------------
// Conferência dos dados (lidos do celular ou de um backup)
// Tudo o que estiver estragado é corrigido ou descartado,
// para o app nunca travar por causa de um dado inválido.
// ------------------------------------------------------------

const MOEDAS_VALIDAS: CodigoMoeda[] = ['EUR', 'BRL', 'USD', 'CHF', 'GBP'];

/** Lê um objeto com segurança. */
type Bruto = Record<string, unknown>;

function ehObjeto(valor: unknown): valor is Bruto {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/** Número de verdade (não NaN, não infinito). */
function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

/** Texto (ou o valor padrão). */
function texto(valor: unknown, padrao = ''): string {
  return typeof valor === 'string' ? valor : padrao;
}

/** Mês no formato "AAAA-MM" válido, ou undefined. */
function mes(valor: unknown): MesAno | undefined {
  return typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : undefined;
}

/** Lista de objetos (ignora o que não for objeto). */
function lista(valor: unknown): Bruto[] {
  return Array.isArray(valor) ? valor.filter(ehObjeto) : [];
}

/** Campos comuns: id e data de criação. */
function base(item: Bruto) {
  return {
    id: texto(item.id) || gerarId(),
    criadoEm: texto(item.criadoEm, new Date().toISOString()),
  };
}

function receitaValida(item: Bruto): Receita | null {
  const valor = numero(item.valor);
  const tipo = item.tipo === 'pontual' ? 'pontual' : 'fixa';
  const mesAno = mes(item.mesAno);
  if (valor === null || valor < 0) return null;
  if (tipo === 'pontual' && mesAno === undefined) return null;
  return {
    ...base(item),
    descricao: texto(item.descricao, 'Receita'),
    valor,
    tipo,
    mesAno,
    mesInicio: mes(item.mesInicio),
    mesFim: mes(item.mesFim),
  };
}

function recorrenteValida(item: Bruto): DividaRecorrente | null {
  const valor = numero(item.valor);
  if (valor === null || valor < 0) return null;
  return {
    ...base(item),
    descricao: texto(item.descricao, 'Conta'),
    valor,
    mesInicio: mes(item.mesInicio),
    mesFim: mes(item.mesFim),
  };
}

function extraValida(item: Bruto): DividaExtra | null {
  const valorParcela = numero(item.valorParcela);
  const totalParcelas = numero(item.totalParcelas);
  const mesInicio = mes(item.mesInicio);
  const valorTotal = numero(item.valorTotal);
  if (valorParcela === null || valorParcela < 0 || mesInicio === undefined) return null;
  if (totalParcelas === null || totalParcelas < 1 || !Number.isInteger(totalParcelas)) return null;
  return {
    ...base(item),
    descricao: texto(item.descricao, 'Compra'),
    valorParcela,
    valorTotal: valorTotal !== null && valorTotal >= 0 ? valorTotal : undefined,
    mesInicio,
    totalParcelas,
  };
}

function categoriaValida(item: Bruto): CategoriaGasto | null {
  const orcamento = numero(item.orcamento);
  if (orcamento === null || orcamento < 0) return null;
  return {
    ...base(item),
    nome: texto(item.nome, 'Categoria'),
    orcamento,
    arquivadaEm: mes(item.arquivadaEm),
  };
}

function gastoValido(item: Bruto): GastoVariavel | null {
  const valor = numero(item.valor);
  const mesAno = mes(item.mesAno);
  if (valor === null || valor < 0 || mesAno === undefined) return null;
  if (texto(item.categoriaId) === '') return null;
  return {
    ...base(item),
    categoriaId: texto(item.categoriaId),
    descricao: texto(item.descricao),
    valor,
    mesAno,
  };
}

/** Aplica a conferência numa lista e descarta os itens inválidos. */
function validarLista<T>(valor: unknown, validar: (item: Bruto) => T | null): T[] {
  return lista(valor)
    .map(validar)
    .filter((item): item is T => item !== null);
}

/** Gastos já no caixa: só números válidos. */
function gastosJaNoCaixaValidos(valor: unknown): Record<string, number> {
  if (!ehObjeto(valor)) return {};
  const resultado: Record<string, number> = {};
  for (const [id, quantia] of Object.entries(valor)) {
    const n = numero(quantia);
    if (n !== null && n >= 0) resultado[id] = n;
  }
  return resultado;
}

/** Um item do histórico (ex.: "Aluguel 650"). */
function itemDoMesValido(item: Bruto): ItemDoMes | null {
  const valor = numero(item.valor);
  if (valor === null) return null;
  return {
    id: texto(item.id) || gerarId(),
    descricao: texto(item.descricao),
    valor,
    parcela: typeof item.parcela === 'string' ? item.parcela : undefined,
    observacao: typeof item.observacao === 'string' ? item.observacao : undefined,
    jaNoCaixa: typeof item.jaNoCaixa === 'boolean' ? item.jaNoCaixa : undefined,
  };
}

/** Um mês guardado no histórico. */
function mesFechadoValido(item: Bruto): MesFechado | null {
  const mesAno = mes(item.mesAno);
  if (mesAno === undefined) return null;
  const n = (campo: unknown) => numero(campo) ?? 0;
  const itens = ehObjeto(item.itens) ? item.itens : {};
  return {
    mesAno,
    rotulo: texto(item.rotulo, mesAno),
    saldoAnterior: n(item.saldoAnterior),
    entradas: n(item.entradas),
    saidasRecorrentes: n(item.saidasRecorrentes),
    saidasExtras: n(item.saidasExtras),
    saidasVariaveis: n(item.saidasVariaveis),
    sobraDoMes: n(item.sobraDoMes),
    saldoFinal: n(item.saldoFinal),
    itens: {
      receitas: validarLista(itens.receitas, itemDoMesValido),
      recorrentes: validarLista(itens.recorrentes, itemDoMesValido),
      extras: validarLista(itens.extras, itemDoMesValido),
      variaveis: validarLista(itens.variaveis, itemDoMesValido),
    },
    atualizadoEm: texto(item.atualizadoEm, new Date().toISOString()),
  };
}

/** Garante que um planejamento lido do celular tem todos os campos e nada estragado. */
function normalizar(salvo: unknown): Planejamento {
  const p: Bruto = ehObjeto(salvo) ? salvo : {};
  const moeda = MOEDAS_VALIDAS.includes(p.moeda as CodigoMoeda)
    ? (p.moeda as CodigoMoeda)
    : DADOS_VAZIOS.moeda;
  const textos = (valor: unknown) =>
    Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string') : [];

  return {
    id: texto(p.id) || gerarId(),
    nome: texto(p.nome).trim() || 'Meu planejamento',
    moeda,
    saldoInicial: numero(p.saldoInicial) ?? 0,
    mesReferencia: mes(p.mesReferencia) ?? mesAnoAtual(),
    receitas: validarLista(p.receitas, receitaValida),
    recorrentes: validarLista(p.recorrentes, recorrenteValida),
    extras: validarLista(p.extras, extraValida),
    categorias: validarLista(p.categorias, categoriaValida),
    gastos: validarLista(p.gastos, gastoValido),
    pagos: textos(p.pagos),
    jaNoCaixa: textos(p.jaNoCaixa),
    gastosJaNoCaixa: gastosJaNoCaixaValidos(p.gastosJaNoCaixa),
    historico: validarLista(p.historico, mesFechadoValido),
  };
}

/** Estado inicial: um planejamento em euro. */
export function estadoNovo(): EstadoApp {
  const primeiro = novoPlanejamento('Meu planejamento', 'EUR');
  return { planejamentos: [primeiro], ativoId: primeiro.id };
}

/**
 * Confere se um conteúdo (lido do celular ou de um arquivo de backup)
 * tem o formato certo e completa o que estiver faltando.
 * Retorna null se não for um estado válido.
 */
export function validarEstado(salvo: unknown): EstadoApp | null {
  if (typeof salvo !== 'object' || salvo === null) return null;
  const objeto = salvo as Partial<EstadoApp>;
  const planejamentos = Array.isArray(objeto.planejamentos)
    ? objeto.planejamentos.map(normalizar)
    : [];
  if (planejamentos.length === 0) return null;
  const ativoExiste = planejamentos.some((p) => p.id === objeto.ativoId);
  return {
    planejamentos,
    ativoId: ativoExiste ? (objeto.ativoId as string) : planejamentos[0].id,
  };
}

/**
 * Carrega os dados salvos.
 * - Se já existe o formato novo, usa ele.
 * - Se só existe o formato antigo (um planejamento), transforma
 *   em "Meu planejamento" sem perder nada.
 * - Se não existe nada, começa com um planejamento vazio.
 */
export async function carregarEstado(): Promise<EstadoApp> {
  try {
    const textoNovo = await AsyncStorage.getItem(CHAVE_ESTADO);
    if (textoNovo !== null) {
      return validarEstado(JSON.parse(textoNovo)) ?? estadoNovo();
    }

    const textoAntigo = await AsyncStorage.getItem(CHAVE_ANTIGA);
    if (textoAntigo !== null) {
      const antigo: unknown = JSON.parse(textoAntigo);
      const migrado = normalizar({
        ...(typeof antigo === 'object' && antigo !== null ? antigo : {}),
        nome: 'Meu planejamento',
      });
      return { planejamentos: [migrado], ativoId: migrado.id };
    }

    return estadoNovo();
  } catch (erro) {
    console.warn('Erro ao carregar os dados:', erro);
    return estadoNovo();
  }
}

/** Salva tudo no celular. */
export async function salvarEstado(estado: EstadoApp): Promise<void> {
  try {
    await AsyncStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado));
  } catch (erro) {
    console.warn('Erro ao salvar os dados:', erro);
  }
}