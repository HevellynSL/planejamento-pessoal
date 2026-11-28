// ============================================================
// lancamentos.tsx — Tela "Lançamentos"
// Lista, adiciona (+ Novo), edita (toque no item) e exclui
// Recorrentes, Extras e Receitas.
// Contas fixas e receitas fixas têm período (começa em / termina em)
// e podem mudar de valor só a partir de um mês.
// ============================================================

import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeletorPlanejamento } from '../components/SeletorPlanejamento';
import {
  Avatar,
  CaixaMarcar,
  CampoValor,
  Cartao,
  Contador,
  CORES,
  DadosMenu,
  MenuEscolha,
  Segmentado,
  SeletorMes,
  SOMBRA,
} from '../components/ui';
import { useDados } from '../DadosContext';
import { converterTextoParaNumero, formatarMoeda, formatarNumero } from '../format';
import {
  calcularParcela,
  dentroDoPeriodo,
  diferencaEmMeses,
  mesAnoAtual,
  mesFinalDaExtra,
  parcelaNoMes,
  rotuloMes,
  somarMeses,
  valorDaParcela,
  valorTotalDaExtra,
} from '../projection';
import { MesAno, TipoReceita } from '../types';

type Aba = 'recorrentes' | 'extras' | 'receitas';

const ABAS: { valor: Aba; rotulo: string }[] = [
  { valor: 'recorrentes', rotulo: 'Recorrentes' },
  { valor: 'extras', rotulo: 'Extras' },
  { valor: 'receitas', rotulo: 'Receitas' },
];

/** Qual lançamento está sendo editado (null = criando um novo). */
type Edicao = { aba: Aba; id: string } | null;

/** Uma linha da lista (formato comum para os 3 tipos). */
interface Linha {
  id: string;
  titulo: string;
  detalhe: string;
  valor: number;
  /** Tem valor neste mês? (se não, não aparece a caixinha de pago) */
  temNoMes: boolean;
  /** Já terminou (o mês final ficou para trás)? */
  encerrada: boolean;
  /** Primeiro e último mês em que conta (vazio = sem limite). */
  primeiroMes?: MesAno;
  ultimoMes?: MesAno;
  /** Receita pontual (não dá para "encerrar", só excluir). */
  pontual?: boolean;
}

/**
 * Texto do período de uma conta/receita fixa.
 * Ex.: "Todo mês", "Desde dez/2026", "Até jun/2027", "mar/2027 a jun/2027"
 */
function textoPeriodo(mesAtual: MesAno, inicio?: MesAno, fim?: MesAno): string {
  const comecaNoFuturo = inicio !== undefined && diferencaEmMeses(mesAtual, inicio) > 0;
  if (inicio && fim) return `${rotuloMes(inicio)} a ${rotuloMes(fim)}`;
  if (inicio) return comecaNoFuturo ? `Começa em ${rotuloMes(inicio)}` : `Desde ${rotuloMes(inicio)}`;
  if (fim) return `Todo mês até ${rotuloMes(fim)}`;
  return 'Todo mês';
}

/** O período já terminou antes do mês atual? */
function jaTerminou(mesAtual: MesAno, fim?: MesAno): boolean {
  return fim !== undefined && diferencaEmMeses(fim, mesAtual) > 0;
}

/**
 * O lançamento já contou em algum mês que passou (desde que o caixa foi informado)?
 * Se sim, excluir mudaria o caixa de hoje, então o melhor é encerrar.
 */
function temHistorico(linha: Linha, mesReferencia: MesAno, mesAtual: MesAno): boolean {
  const ultimoPassado = somarMeses(mesAtual, -1);
  if (diferencaEmMeses(mesReferencia, ultimoPassado) < 0) return false; // nenhum mês passou
  const inicio =
    linha.primeiroMes && diferencaEmMeses(mesReferencia, linha.primeiroMes) > 0
      ? linha.primeiroMes
      : mesReferencia;
  const fim =
    linha.ultimoMes && diferencaEmMeses(linha.ultimoMes, ultimoPassado) > 0
      ? linha.ultimoMes
      : ultimoPassado;
  return diferencaEmMeses(inicio, fim) >= 0;
}

export default function TelaLancamentos() {
  const {
    dados,
    removerRecorrente,
    removerExtra,
    removerReceita,
    encerrarLancamento,
    estaPago,
    alternarPago,
  } = useDados();

  const [aba, setAba] = useState<Aba>('recorrentes');
  const [modalAberto, setModalAberto] = useState(false);
  const [edicao, setEdicao] = useState<Edicao>(null);
  const [verEncerradas, setVerEncerradas] = useState(false);
  const [menu, setMenu] = useState<DadosMenu | null>(null);

  const moeda = dados.moeda;
  const mesAtual = mesAnoAtual();
  const ehEntrada = aba === 'receitas';

  // Monta as linhas da lista conforme a aba escolhida
  let linhas: Linha[] = [];
  let remover: (id: string) => void = () => {};
  let textoVazio = '';
  let rotuloTotal = '';
  let valorTotal = 0;

  if (aba === 'recorrentes') {
    linhas = dados.recorrentes.map((d) => ({
      id: d.id,
      titulo: d.descricao,
      detalhe: textoPeriodo(mesAtual, d.mesInicio, d.mesFim),
      valor: d.valor,
      temNoMes: dentroDoPeriodo(mesAtual, d.mesInicio, d.mesFim),
      encerrada: jaTerminou(mesAtual, d.mesFim),
      primeiroMes: d.mesInicio,
      ultimoMes: d.mesFim,
    }));
    remover = removerRecorrente;
    textoVazio = 'Nenhuma dívida recorrente ainda.\nAdicione aluguel, internet, academia...';
    rotuloTotal = 'Total por mês';
    valorTotal = dados.recorrentes
      .filter((d) => dentroDoPeriodo(mesAtual, d.mesInicio, d.mesFim))
      .reduce((s, d) => s + d.valor, 0);
  } else if (aba === 'extras') {
    linhas = dados.extras.map((e) => {
      const parcelaAtual = parcelaNoMes(e, mesAtual);
      const total = formatarMoeda(valorTotalDaExtra(e), moeda);
      const periodo =
        e.totalParcelas === 1
          ? `Compra única · ${rotuloMes(e.mesInicio)}`
          : `${e.totalParcelas}x · total ${total} · ${rotuloMes(e.mesInicio)} a ${rotuloMes(mesFinalDaExtra(e))}`;
      const situacao = parcelaAtual !== null ? ` · agora ${parcelaAtual}/${e.totalParcelas}` : '';
      return {
        id: e.id,
        titulo: e.descricao,
        detalhe: periodo + situacao,
        valor: valorDaParcela(e, parcelaAtual ?? 1),
        temNoMes: parcelaAtual !== null,
        encerrada: diferencaEmMeses(mesFinalDaExtra(e), mesAtual) > 0,
        primeiroMes: e.mesInicio,
        ultimoMes: mesFinalDaExtra(e),
      };
    });
    remover = removerExtra;
    textoVazio = 'Nenhuma dívida extra ainda.\nAdicione compras únicas ou parceladas.';
    rotuloTotal = 'Neste mês';
    valorTotal = dados.extras.reduce((s, e) => {
      const parcela = parcelaNoMes(e, mesAtual);
      return parcela === null ? s : s + valorDaParcela(e, parcela);
    }, 0);
  } else {
    linhas = dados.receitas.map((r) => {
      const ehFixa = r.tipo === 'fixa';
      const mesPontual = r.mesAno ?? mesAtual;
      return {
        id: r.id,
        titulo: r.descricao,
        detalhe: ehFixa
          ? `Fixa · ${textoPeriodo(mesAtual, r.mesInicio, r.mesFim)}`
          : `Pontual · ${rotuloMes(mesPontual)}`,
        valor: r.valor,
        temNoMes: ehFixa
          ? dentroDoPeriodo(mesAtual, r.mesInicio, r.mesFim)
          : r.mesAno === mesAtual,
        encerrada: ehFixa
          ? jaTerminou(mesAtual, r.mesFim)
          : diferencaEmMeses(mesPontual, mesAtual) > 0,
        primeiroMes: ehFixa ? r.mesInicio : mesPontual,
        ultimoMes: ehFixa ? r.mesFim : mesPontual,
        pontual: !ehFixa,
      };
    });
    remover = removerReceita;
    textoVazio = 'Nenhuma receita ainda.\nAdicione salário, freelance, vendas...';
    rotuloTotal = 'Fixas por mês';
    valorTotal = dados.receitas
      .filter((r) => r.tipo === 'fixa' && dentroDoPeriodo(mesAtual, r.mesInicio, r.mesFim))
      .reduce((s, r) => s + r.valor, 0);
  }

  // Itens que já terminaram ficam guardados numa seção separada
  const linhasEncerradas = linhas.filter((l) => l.encerrada);
  const linhasAtuais = linhas.filter((l) => !l.encerrada);

  // Quantos lançamentos deste mês já estão marcados como pagos/recebidos
  const linhasDoMes = linhas.filter((l) => l.temNoMes);
  const quantosPagos = linhasDoMes.filter((l) => estaPago(l.id, mesAtual)).length;
  const palavraPago = ehEntrada ? 'recebidos' : 'pagos';

  function abrirNovo() {
    setEdicao(null);
    setModalAberto(true);
  }

  function abrirEdicao(linha: Linha) {
    setEdicao({ aba, id: linha.id });
    setModalAberto(true);
  }

  function confirmarExclusao(linha: Linha) {
    // Sem histórico: pode excluir sem problema
    if (!temHistorico(linha, dados.mesReferencia, mesAtual)) {
      Alert.alert('Excluir lançamento', `Deseja excluir "${linha.titulo}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => remover(linha.id) },
      ]);
      return;
    }

    const avisoCaixa =
      'Ele já contou em meses que passaram. Excluir muda o caixa desses meses (e o de hoje).';

    // Já terminou, ou é pontual: não tem o que encerrar, só avisar
    if (linha.encerrada || linha.pontual) {
      Alert.alert('Excluir lançamento', `${avisoCaixa} Excluir "${linha.titulo}" mesmo assim?`, [
        { text: 'Manter', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => remover(linha.id) },
      ]);
      return;
    }

    // Ainda ativo e com histórico: o certo é encerrar
    const tipo = aba === 'recorrentes' ? 'recorrente' : aba === 'extras' ? 'extra' : 'receita';
    const mesAnterior = somarMeses(mesAtual, -1);
    const palavra = ehEntrada ? 'recebo' : 'pago';
    setMenu({
      titulo: `Encerrar "${linha.titulo}"`,
      mensagem:
        'Encerrar guarda o histórico e o caixa continua certo. ' +
        'Excluir só se você lançou por engano.',
      opcoes: [
        {
          texto: `Último mês que ${palavra}: ${rotuloMes(mesAtual)}`,
          aoEscolher: () => encerrarLancamento(tipo, linha.id, mesAtual),
        },
        {
          texto: `Último mês que ${palavra}: ${rotuloMes(mesAnterior)}`,
          aoEscolher: () => encerrarLancamento(tipo, linha.id, mesAnterior),
        },
        {
          texto: 'Excluir de vez (lancei por engano)',
          destrutivo: true,
          aoEscolher: () =>
            Alert.alert('Excluir de vez?', avisoCaixa, [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Excluir', style: 'destructive', onPress: () => remover(linha.id) },
            ]),
        },
      ],
    });
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      {/* Cabeçalho */}
      <View style={estilos.cabecalho}>
        <View>
          <Text style={estilos.titulo}>Lançamentos</Text>
        </View>
        <Pressable
          onPress={abrirNovo}
          style={({ pressed }) => [estilos.botaoNovo, pressed && { opacity: 0.8 }]}
        >
          <Text style={estilos.botaoNovoTexto}>+ Novo</Text>
        </Pressable>
      </View>

      <SeletorPlanejamento />

      <Segmentado opcoes={ABAS} valor={aba} aoMudar={setAba} />

      <ScrollView contentContainerStyle={estilos.conteudo} showsVerticalScrollIndicator={false}>
        {linhasAtuais.length === 0 && linhasEncerradas.length === 0 ? (
          <View style={estilos.vazio}>
            <View style={estilos.vazioIcone}>
              <Text style={estilos.vazioIconeTexto}>+</Text>
            </View>
            <Text style={estilos.vazioTexto}>{textoVazio}</Text>
            <Pressable onPress={abrirNovo} style={estilos.vazioBotao}>
              <Text style={estilos.vazioBotaoTexto}>Adicionar agora</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* Total */}
            <View style={[estilos.total, ehEntrada ? estilos.totalEntrada : estilos.totalSaida]}>
              <View>
                <Text style={estilos.totalRotulo}>{rotuloTotal}</Text>
                {linhasDoMes.length > 0 && (
                  <Text style={estilos.totalPagos}>
                    {quantosPagos} de {linhasDoMes.length} {palavraPago} em {rotuloMes(mesAtual)}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  estilos.totalValor,
                  { color: ehEntrada ? CORES.positivo : CORES.negativo },
                ]}
              >
                {formatarMoeda(valorTotal, moeda)}
              </Text>
            </View>

            {/* Lista */}
            {linhasAtuais.length > 0 && (
            <Cartao style={estilos.lista}>
              {linhasAtuais.map((linha, indice) => {
                const pago = linha.temNoMes && estaPago(linha.id, mesAtual);
                return (
                <Pressable
                  key={linha.id}
                  onPress={() => abrirEdicao(linha)}
                  style={({ pressed }) => [
                    estilos.linha,
                    indice > 0 && estilos.linhaComSeparador,
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  {/* Caixinha de pago/recebido (só se tiver valor neste mês) */}
                  {linha.temNoMes ? (
                    <CaixaMarcar
                      marcado={pago}
                      aoTocar={() => alternarPago(linha.id, mesAtual)}
                    />
                  ) : (
                    <View style={estilos.semCaixa} />
                  )}
                  <View style={pago && estilos.itemPago}>
                    <Avatar texto={linha.titulo} tipo={ehEntrada ? 'entrada' : 'saida'} />
                  </View>
                  <View style={[estilos.linhaTextos, pago && estilos.itemPago]}>
                    <Text
                      style={[estilos.linhaTitulo, pago && estilos.tituloPago]}
                      numberOfLines={1}
                    >
                      {linha.titulo}
                    </Text>
                    <Text style={estilos.linhaDetalhe} numberOfLines={1}>
                      {pago ? (ehEntrada ? '✓ Recebido · ' : '✓ Pago · ') : ''}
                      {linha.detalhe}
                    </Text>
                  </View>
                  <View style={estilos.linhaDireita}>
                    <Text
                      style={[
                        estilos.linhaValor,
                        { color: ehEntrada ? CORES.positivo : CORES.texto },
                      ]}
                    >
                      {ehEntrada ? '+' : '−'} {formatarMoeda(linha.valor, moeda)}
                    </Text>
                    <Pressable onPress={() => confirmarExclusao(linha)} hitSlop={10}>
                      <Text style={estilos.excluir}>Excluir</Text>
                    </Pressable>
                  </View>
                </Pressable>
                );
              })}
            </Cartao>
            )}

            {/* Itens que já terminaram (guardados para o histórico) */}
            {linhasEncerradas.length > 0 && (
              <>
                <Pressable onPress={() => setVerEncerradas(!verEncerradas)} hitSlop={8}>
                  <Text style={estilos.tituloEncerradas}>
                    Encerrados ({linhasEncerradas.length}) {verEncerradas ? '▲' : '▼'}
                  </Text>
                </Pressable>
                {verEncerradas && (
                  <Cartao style={estilos.lista}>
                    {linhasEncerradas.map((linha, indice) => (
                      <Pressable
                        key={linha.id}
                        onPress={() => abrirEdicao(linha)}
                        style={[estilos.linha, indice > 0 && estilos.linhaComSeparador]}
                      >
                        <View style={estilos.itemPago}>
                          <Avatar texto={linha.titulo} tipo={ehEntrada ? 'entrada' : 'saida'} />
                        </View>
                        <View style={[estilos.linhaTextos, estilos.itemPago]}>
                          <Text style={estilos.linhaTitulo} numberOfLines={1}>
                            {linha.titulo}
                          </Text>
                          <Text style={estilos.linhaDetalhe} numberOfLines={1}>
                            {linha.detalhe}
                          </Text>
                        </View>
                        <View style={estilos.linhaDireita}>
                          <Text style={[estilos.linhaValor, estilos.itemPago]}>
                            {formatarMoeda(linha.valor, moeda)}
                          </Text>
                          <Pressable onPress={() => confirmarExclusao(linha)} hitSlop={10}>
                            <Text style={estilos.excluir}>Excluir</Text>
                          </Pressable>
                        </View>
                      </Pressable>
                    ))}
                  </Cartao>
                )}
              </>
            )}

            <Text style={estilos.dicaLista}>
              Toque na bolinha para marcar como {ehEntrada ? 'recebido' : 'pago'} · toque no
              item para editar
            </Text>
          </>
        )}
      </ScrollView>

      <ModalLancamento
        visivel={modalAberto}
        abaInicial={aba}
        edicao={edicao}
        aoFechar={() => setModalAberto(false)}
      />
      <MenuEscolha menu={menu} aoFechar={() => setMenu(null)} />
    </SafeAreaView>
  );
}

// ============================================================
// Janela de cadastro e edição
// - "+ Novo": formulário vazio
// - Toque num item: formulário preenchido para editar
// ============================================================

function ModalLancamento(props: {
  visivel: boolean;
  abaInicial: Aba;
  edicao: Edicao;
  aoFechar: () => void;
}) {
  const {
    dados,
    adicionarRecorrente,
    adicionarExtra,
    adicionarReceita,
    editarRecorrente,
    editarExtra,
    editarReceita,
    mudarValorAPartirDe,
  } = useDados();
  const moeda = dados.moeda;
  const editando = props.edicao !== null;

  const [tipo, setTipo] = useState<Aba>(props.abaInicial);
  const [descricao, setDescricao] = useState('');
  const [valorTexto, setValorTexto] = useState('');
  const [parcelas, setParcelas] = useState(1);
  const [mesInicio, setMesInicio] = useState(mesAnoAtual());
  const [tipoReceita, setTipoReceita] = useState<TipoReceita>('fixa');
  // Período das contas fixas / receitas fixas
  const [inicio, setInicio] = useState<MesAno | undefined>(mesAnoAtual());
  const [temFim, setTemFim] = useState(false);
  const [fim, setFim] = useState<MesAno>(mesAnoAtual());
  // Valor original (para saber se mudou ao editar)
  const [valorOriginal, setValorOriginal] = useState<number | null>(null);
  // Pergunta "a partir de quando vale o novo valor?" (aparece no lugar do botão salvar)
  const [perguntaValor, setPerguntaValor] = useState<{
    id: string;
    valor: number;
    descricao: string;
    mesFim: MesAno | undefined;
  } | null>(null);

  const mesAtual = mesAnoAtual();
  const temPeriodo = tipo === 'recorrentes' || (tipo === 'receitas' && tipoReceita === 'fixa');

  /** Ao abrir: limpa o formulário (novo) ou preenche com o item (edição). */
  function aoAbrir() {
    // Começa sempre limpo
    setTipo(props.abaInicial);
    setDescricao('');
    setValorTexto('');
    setParcelas(1);
    setMesInicio(mesAnoAtual());
    setTipoReceita('fixa');
    setInicio(mesAnoAtual());
    setTemFim(false);
    setFim(mesAnoAtual());
    setValorOriginal(null);
    setPerguntaValor(null);

    const edicao = props.edicao;
    if (edicao === null) return;
    setTipo(edicao.aba);

    if (edicao.aba === 'recorrentes') {
      const item = dados.recorrentes.find((d) => d.id === edicao.id);
      if (item) {
        setDescricao(item.descricao);
        setValorTexto(formatarNumero(item.valor));
        setValorOriginal(item.valor);
        setInicio(item.mesInicio);
        setTemFim(item.mesFim !== undefined);
        setFim(item.mesFim ?? mesAnoAtual());
      }
    } else if (edicao.aba === 'extras') {
      const item = dados.extras.find((e) => e.id === edicao.id);
      if (item) {
        setDescricao(item.descricao);
        // Nas dívidas extras o campo mostra o VALOR TOTAL da compra
        setValorTexto(formatarNumero(valorTotalDaExtra(item)));
        setParcelas(item.totalParcelas);
        setMesInicio(item.mesInicio);
      }
    } else {
      const item = dados.receitas.find((r) => r.id === edicao.id);
      if (item) {
        setDescricao(item.descricao);
        setValorTexto(formatarNumero(item.valor));
        setValorOriginal(item.valor);
        setTipoReceita(item.tipo);
        if (item.mesAno) setMesInicio(item.mesAno);
        setInicio(item.mesInicio);
        setTemFim(item.mesFim !== undefined);
        setFim(item.mesFim ?? mesAnoAtual());
      }
    }
  }

  function salvar() {
    const valor = converterTextoParaNumero(valorTexto);
    const descricaoLimpa = descricao.trim();

    if (descricaoLimpa === '') {
      Alert.alert('Falta a descrição', 'Escreva o nome do lançamento.');
      return;
    }
    if (valor === null || valor <= 0) {
      Alert.alert('Valor inválido', 'Digite um valor maior que zero.');
      return;
    }

    const id = props.edicao?.id;
    const mesFim = temPeriodo && temFim ? fim : undefined;

    if (temPeriodo && inicio && mesFim && diferencaEmMeses(inicio, mesFim) < 0) {
      Alert.alert('Período inválido', 'O mês final precisa ser depois do mês de início.');
      return;
    }

    // Editando uma conta/receita fixa que mudou de valor e já existia antes
    // deste mês: perguntar se o valor novo vale para sempre ou só daqui pra frente
    const jaExistiaAntes = inicio === undefined || diferencaEmMeses(inicio, mesAtual) > 0;
    if (id && temPeriodo && valorOriginal !== null && valor !== valorOriginal && jaExistiaAntes) {
      setPerguntaValor({ id, valor, descricao: descricaoLimpa, mesFim });
      return;
    }

    salvarSimples(id, valor, descricaoLimpa, mesFim);
    props.aoFechar();
  }

  /** Resposta da pergunta "a partir de quando vale o novo valor?". */
  function responderValor(aPartirDe: MesAno | 'todos') {
    const p = perguntaValor;
    if (p === null || valorOriginal === null) return;

    if (aPartirDe === 'todos') {
      // Corrigir: o valor novo vale em todos os meses
      salvarSimples(p.id, p.valor, p.descricao, p.mesFim);
    } else {
      // Salva nome e período com o valor antigo, depois muda o valor só a partir do mês
      if (tipo === 'recorrentes') {
        editarRecorrente(p.id, {
          descricao: p.descricao,
          valor: valorOriginal,
          mesInicio: inicio,
          mesFim: p.mesFim,
        });
      } else {
        editarReceita(p.id, {
          descricao: p.descricao,
          valor: valorOriginal,
          tipo: 'fixa',
          mesInicio: inicio,
          mesFim: p.mesFim,
        });
      }
      mudarValorAPartirDe(tipo === 'recorrentes' ? 'recorrente' : 'receita', p.id, p.valor, aPartirDe);
    }
    props.aoFechar();
  }

  /** Cria ou edita normalmente (sem dividir o valor por período). */
  function salvarSimples(
    id: string | undefined,
    valor: number,
    descricaoLimpa: string,
    mesFim: MesAno | undefined
  ) {
    if (tipo === 'recorrentes') {
      const novo = { descricao: descricaoLimpa, valor, mesInicio: inicio, mesFim };
      if (id) editarRecorrente(id, novo);
      else adicionarRecorrente(novo);
    } else if (tipo === 'extras') {
      // O usuário digita o valor TOTAL; a parcela é calculada aqui
      // (a última parcela acerta os centavos para o total bater exato)
      const novo = {
        descricao: descricaoLimpa,
        valorParcela: calcularParcela(valor, parcelas),
        valorTotal: valor,
        mesInicio,
        totalParcelas: parcelas,
      };
      if (id) editarExtra(id, novo);
      else adicionarExtra(novo);
    } else {
      const ehFixa = tipoReceita === 'fixa';
      const novo = {
        descricao: descricaoLimpa,
        valor,
        tipo: tipoReceita,
        mesAno: ehFixa ? undefined : mesInicio,
        mesInicio: ehFixa ? inicio : undefined,
        mesFim: ehFixa ? mesFim : undefined,
      };
      if (id) editarReceita(id, novo);
      else adicionarReceita(novo);
    }
  }

  const valorNumero = converterTextoParaNumero(valorTexto) ?? 0;
  // Dívidas extras: valor de cada parcela a partir do total
  const valorParcela = calcularParcela(valorNumero, parcelas);
  const valorUltimaParcela = valorDaParcela(
    { id: '', descricao: '', criadoEm: '', mesInicio, valorParcela, valorTotal: valorNumero, totalParcelas: parcelas },
    parcelas
  );

  return (
    <Modal
      visible={props.visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={aoAbrir}
      onRequestClose={props.aoFechar}
    >
      <View style={estilos.modal}>
        {/* Barra superior */}
        <View style={estilos.modalBarra}>
          <Pressable onPress={props.aoFechar} hitSlop={10} style={estilos.modalLado}>
            <Text style={estilos.modalCancelar} numberOfLines={1}>
              Cancelar
            </Text>
          </Pressable>
          <Text style={estilos.modalTitulo}>
            {editando ? 'Editar lançamento' : 'Novo lançamento'}
          </Text>
          <View style={estilos.modalLado} />
        </View>

        <ScrollView
          contentContainerStyle={estilos.modalConteudo}
          keyboardShouldPersistTaps="handled"
        >
          {/* Ao editar, o tipo não muda (só os dados) */}
          {!editando && <Segmentado opcoes={ABAS} valor={tipo} aoMudar={setTipo} />}

          {/* Valor em destaque */}
          <Cartao style={estilos.cartaoValor}>
            <Text style={estilos.campoRotuloCentro}>
              {tipo === 'extras' ? 'Valor total da compra' : 'Valor'}
            </Text>
            <CampoValor texto={valorTexto} aoMudar={setValorTexto} moeda={moeda} grande />
          </Cartao>

          {/* Descrição */}
          <Cartao>
            <Text style={estilos.campoRotulo}>Descrição</Text>
            <TextInput
              value={descricao}
              onChangeText={setDescricao}
              placeholder={
                tipo === 'receitas' ? 'Ex.: Salário' : tipo === 'extras' ? 'Ex.: Celular' : 'Ex.: Aluguel'
              }
              placeholderTextColor="#B9C2BB"
              style={estilos.campoInput}
            />
          </Cartao>

          {/* Campos só das dívidas extras */}
          {tipo === 'extras' && (
            <Cartao>
              <View style={estilos.campoLinha}>
                <Text style={estilos.campoRotulo}>Parcelas</Text>
                <Contador valor={parcelas} aoMudar={setParcelas} />
              </View>
              <View style={[estilos.campoLinha, estilos.linhaComSeparador]}>
                <Text style={estilos.campoRotulo}>1ª parcela</Text>
                <SeletorMes valor={mesInicio} aoMudar={setMesInicio} />
              </View>
              <View style={estilos.dica}>
                {parcelas === 1 ? (
                  <Text style={estilos.dicaTexto}>
                    Compra única: {formatarMoeda(valorNumero, moeda)} só no mês escolhido.
                  </Text>
                ) : (
                  <>
                    <Text style={estilos.dicaRotulo}>Você vai pagar</Text>
                    <Text style={estilos.dicaParcela}>
                      {parcelas}x de {formatarMoeda(valorParcela, moeda)}
                    </Text>
                    <Text style={estilos.dicaTexto}>
                      de {rotuloMes(mesInicio)} a{' '}
                      {rotuloMes(somarMeses(mesInicio, parcelas - 1))}
                    </Text>
                    {valorUltimaParcela !== valorParcela && (
                      <Text style={estilos.dicaCentavos}>
                        A última parcela é de {formatarMoeda(valorUltimaParcela, moeda)} para
                        fechar o total exato.
                      </Text>
                    )}
                  </>
                )}
              </View>
            </Cartao>
          )}

          {/* Campos só das receitas */}
          {tipo === 'receitas' && (
            <Cartao>
              <Segmentado
                opcoes={[
                  { valor: 'fixa', rotulo: 'Fixa (todo mês)' },
                  { valor: 'pontual', rotulo: 'Pontual (1 mês)' },
                ]}
                valor={tipoReceita}
                aoMudar={setTipoReceita}
              />
              {tipoReceita === 'pontual' && (
                <View style={[estilos.campoLinha, { marginTop: 12 }]}>
                  <Text style={estilos.campoRotulo}>Mês</Text>
                  <SeletorMes valor={mesInicio} aoMudar={setMesInicio} />
                </View>
              )}
            </Cartao>
          )}

          {/* Período (contas fixas e receitas fixas) */}
          {temPeriodo && (
            <Cartao>
              <View style={estilos.campoLinha}>
                <Text style={estilos.campoRotulo}>Começa em</Text>
                {inicio === undefined ? (
                  <Pressable onPress={() => setInicio(mesAtual)} hitSlop={8}>
                    <Text style={estilos.desdeSempre}>Desde sempre · alterar</Text>
                  </Pressable>
                ) : (
                  <SeletorMes valor={inicio} aoMudar={setInicio} />
                )}
              </View>
              <View style={[estilos.campoLinha, estilos.linhaComSeparador]}>
                <Text style={estilos.campoRotulo}>Termina</Text>
                <View style={estilos.seletorFim}>
                  <Segmentado
                    opcoes={[
                      { valor: 'nao', rotulo: 'Sem fim' },
                      { valor: 'sim', rotulo: 'Tem fim' },
                    ]}
                    valor={temFim ? 'sim' : 'nao'}
                    aoMudar={(v) => setTemFim(v === 'sim')}
                  />
                </View>
              </View>
              {temFim && (
                <View style={estilos.campoLinha}>
                  <Text style={estilos.campoRotulo}>Último mês</Text>
                  <SeletorMes valor={fim} aoMudar={setFim} />
                </View>
              )}
            </Cartao>
          )}

          {tipo === 'recorrentes' && (
            <Text style={estilos.ajudaFora}>
              Contas fixas são descontadas todo mês dentro do período. Se o valor mudar (ex.:
              aluguel subiu), edite e escolha a partir de quando vale o novo valor.
            </Text>
          )}

          {perguntaValor !== null ? (
            /* O valor mudou: a partir de quando vale? */
            <Cartao style={estilos.pergunta}>
              <Text style={estilos.perguntaTitulo}>O valor mudou</Text>
              <Text style={estilos.perguntaTexto}>
                A partir de quando vale {formatarMoeda(perguntaValor.valor, moeda)}? Os meses
                anteriores continuam com {formatarMoeda(valorOriginal ?? 0, moeda)}.
              </Text>
              <Pressable onPress={() => responderValor(mesAtual)} style={estilos.opcao}>
                <Text style={estilos.opcaoTexto}>A partir de {rotuloMes(mesAtual)}</Text>
              </Pressable>
              <Pressable
                onPress={() => responderValor(somarMeses(mesAtual, 1))}
                style={estilos.opcao}
              >
                <Text style={estilos.opcaoTexto}>
                  A partir de {rotuloMes(somarMeses(mesAtual, 1))}
                </Text>
              </Pressable>
              <Pressable onPress={() => responderValor('todos')} style={estilos.opcao}>
                <Text style={estilos.opcaoTexto}>Corrigir em todos os meses</Text>
              </Pressable>
              <Pressable onPress={() => setPerguntaValor(null)} hitSlop={8}>
                <Text style={estilos.voltar}>Voltar e editar</Text>
              </Pressable>
            </Cartao>
          ) : (
            /* Botão salvar grande */
            <Pressable
              onPress={salvar}
              style={({ pressed }) => [estilos.botaoSalvar, pressed && { opacity: 0.85 }]}
            >
              <Text style={estilos.botaoSalvarTexto}>
                {editando ? 'Salvar alterações' : 'Salvar lançamento'}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ============================================================
// Estilos
// ============================================================

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: CORES.fundo,
    paddingHorizontal: 20,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 14,
  },
  subtitulo: {
    fontSize: 15,
    color: CORES.textoSecundario,
  },
  titulo: {
    fontSize: 34,
    fontWeight: '800',
    color: CORES.texto,
    letterSpacing: -0.5,
  },
  botaoNovo: {
    backgroundColor: CORES.primaria,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 4,
    ...SOMBRA,
  },
  botaoNovoTexto: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  conteudo: {
    paddingTop: 18,
    paddingBottom: 130,
  },

  // Lista vazia
  vazio: {
    alignItems: 'center',
    marginTop: 48,
    paddingHorizontal: 20,
  },
  vazioIcone: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: CORES.mentaClara,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  vazioIconeTexto: {
    fontSize: 32,
    fontWeight: '600',
    color: CORES.primaria,
    marginTop: -3,
  },
  vazioTexto: {
    textAlign: 'center',
    color: CORES.textoSecundario,
    fontSize: 15,
    lineHeight: 22,
  },
  vazioBotao: {
    marginTop: 18,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: CORES.mentaClara,
  },
  vazioBotaoTexto: {
    color: CORES.primaria,
    fontWeight: '700',
    fontSize: 15,
  },

  // Total
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 14,
  },
  totalEntrada: {
    backgroundColor: CORES.mentaClara,
  },
  totalSaida: {
    backgroundColor: CORES.negativoClaro,
  },
  totalRotulo: {
    fontSize: 14,
    fontWeight: '600',
    color: CORES.texto,
  },
  totalPagos: {
    fontSize: 12,
    color: CORES.textoSecundario,
    marginTop: 2,
  },
  totalValor: {
    fontSize: 18,
    fontWeight: '800',
  },

  // Lista
  lista: {
    paddingVertical: 6,
  },
  linha: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  linhaComSeparador: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CORES.separador,
  },
  linhaTextos: {
    flex: 1,
  },
  semCaixa: {
    width: 26,
  },
  itemPago: {
    opacity: 0.5,
  },
  tituloPago: {
    textDecorationLine: 'line-through',
  },
  linhaTitulo: {
    fontSize: 16,
    fontWeight: '600',
    color: CORES.texto,
  },
  linhaDetalhe: {
    fontSize: 12,
    color: CORES.textoSecundario,
    marginTop: 3,
  },
  linhaDireita: {
    alignItems: 'flex-end',
  },
  linhaValor: {
    fontSize: 15,
    fontWeight: '700',
  },
  dicaLista: {
    fontSize: 12,
    color: CORES.textoSecundario,
    textAlign: 'center',
    marginTop: 12,
  },
  tituloEncerradas: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: CORES.textoSecundario,
    textTransform: 'uppercase',
    marginTop: 22,
    marginBottom: 10,
    marginLeft: 4,
  },
  desdeSempre: {
    fontSize: 15,
    fontWeight: '600',
    color: CORES.primaria,
  },
  seletorFim: {
    width: 190,
  },
  excluir: {
    fontSize: 12,
    color: CORES.negativo,
    marginTop: 4,
  },

  // Janela de cadastro
  modal: {
    flex: 1,
    backgroundColor: CORES.fundo,
  },
  modalBarra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 10,
  },
  modalTitulo: {
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
  },
  modalLado: {
    flex: 1, // os dois lados ocupam o mesmo espaço e o título fica no meio
  },
  modalCancelar: {
    fontSize: 16,
    color: CORES.primaria,
  },
  modalConteudo: {
    padding: 20,
    gap: 14,
    paddingBottom: 60,
  },
  cartaoValor: {
    alignItems: 'center',
    paddingVertical: 22,
  },
  campoRotuloCentro: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  campoRotulo: {
    fontSize: 13,
    color: CORES.textoSecundario,
    marginBottom: 4,
  },
  campoInput: {
    fontSize: 17,
    color: CORES.texto,
    paddingVertical: 6,
  },
  campoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  dica: {
    marginTop: 8,
    backgroundColor: CORES.mentaClara,
    borderRadius: 12,
    padding: 10,
  },
  dicaRotulo: {
    fontSize: 12,
    color: CORES.primaria,
    textAlign: 'center',
  },
  dicaParcela: {
    fontSize: 22,
    fontWeight: '800',
    color: CORES.primaria,
    textAlign: 'center',
    marginVertical: 2,
  },
  dicaTexto: {
    fontSize: 13,
    color: CORES.primaria,
    fontWeight: '600',
    textAlign: 'center',
  },
  dicaCentavos: {
    fontSize: 12,
    color: CORES.primaria,
    textAlign: 'center',
    marginTop: 4,
  },
  pergunta: {
    gap: 10,
  },
  perguntaTitulo: {
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
    textAlign: 'center',
  },
  perguntaTexto: {
    fontSize: 14,
    color: CORES.textoSecundario,
    textAlign: 'center',
    lineHeight: 20,
  },
  opcao: {
    backgroundColor: CORES.mentaClara,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  opcaoTexto: {
    fontSize: 16,
    fontWeight: '600',
    color: CORES.primaria,
  },
  voltar: {
    fontSize: 15,
    color: CORES.textoSecundario,
    textAlign: 'center',
    paddingVertical: 6,
  },
  ajudaFora: {
    fontSize: 13,
    color: CORES.textoSecundario,
    textAlign: 'center',
    marginHorizontal: 10,
  },
  botaoSalvar: {
    marginTop: 6,
    backgroundColor: CORES.primaria,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    ...SOMBRA,
  },
  botaoSalvarTexto: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});