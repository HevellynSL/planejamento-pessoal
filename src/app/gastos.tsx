// ============================================================
// gastos.tsx — Tela "Gastos do mês"
// Categorias com orçamento mensal (Mercado 400, Farmácia 50...)
// e os gastos reais lançados em cada mês (52,30 no Lidl...).
//
// - Meses futuros usam o orçamento como estimativa
// - No mês atual, o app compara o real com o orçamento
// - Cada mês começa do zero
// - Categoria com gastos antigos é ARQUIVADA (não apagada),
//   para o caixa dos meses passados não mudar
// - A Linha do Tempo pode abrir esta tela já num mês escolhido
// ============================================================

import { useEffect, useState } from 'react';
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
  CampoValor,
  Cartao,
  CORES,
  SeletorMes,
  SOMBRA,
} from '../components/ui';
import { useDados } from '../DadosContext';
import { converterTextoParaNumero, formatarMoeda, formatarNumero } from '../format';
import { usePedidoMesDosGastos } from '../navegacaoGastos';
import { categoriaArquivadaNoMes, mesAnoAtual, rotuloMes, totalGastoNoMes } from '../projection';
import { CategoriaGasto, MesAno } from '../types';

export default function TelaGastos() {
  const { dados, removerGasto, reativarCategoria } = useDados();
  const moeda = dados.moeda;

  // Mês que está sendo visto (começa no mês atual)
  const [mes, setMes] = useState<MesAno>(mesAnoAtual());

  // Veio da Linha do Tempo ("Gastos do mês ›")? Abre naquele mês.
  const pedido = usePedidoMesDosGastos();
  useEffect(() => {
    if (pedido) setMes(pedido.mes);
  }, [pedido]);
  // Categoria aberta (mostrando os gastos dela)
  const [aberta, setAberta] = useState<string | null>(null);
  // Janelas
  const [novoGastoEm, setNovoGastoEm] = useState<string | null | undefined>(undefined);
  const [categoriaEditando, setCategoriaEditando] = useState<CategoriaGasto | null | undefined>(
    undefined
  );

  const ehMesAtual = mes === mesAnoAtual();

  // Categorias que aparecem neste mês (as arquivadas só aparecem nos meses antigos)
  const categoriasAtivas = dados.categorias.filter((c) => !categoriaArquivadaNoMes(c, mes));
  const categoriasDoMes = dados.categorias.filter(
    (c) => !categoriaArquivadaNoMes(c, mes) || totalGastoNoMes(dados, c.id, mes) > 0
  );
  // Arquivadas hoje (para poder reativar)
  const arquivadas = dados.categorias.filter((c) => categoriaArquivadaNoMes(c, mesAnoAtual()));

  // Totais do mês
  const totalOrcado = categoriasAtivas.reduce((s, c) => s + c.orcamento, 0);
  const totalReal = categoriasDoMes.reduce(
    (s, c) => s + totalGastoNoMes(dados, c.id, mes),
    0
  );
  const restante = totalOrcado - totalReal;

  function confirmarExclusaoGasto(id: string, texto: string) {
    Alert.alert('Excluir gasto', `Excluir "${texto}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => removerGasto(id) },
    ]);
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <ScrollView contentContainerStyle={estilos.conteudo} showsVerticalScrollIndicator={false}>
        {/* Cabeçalho */}
        <View style={estilos.cabecalho}>
          <View>
            <Text style={estilos.titulo}>Gastos do mês</Text>
          </View>
          {categoriasAtivas.length > 0 && (
            <Pressable
              onPress={() => setNovoGastoEm(null)}
              style={({ pressed }) => [estilos.botaoNovo, pressed && { opacity: 0.8 }]}
            >
              <Text style={estilos.botaoNovoTexto}>+ Gasto</Text>
            </Pressable>
          )}
        </View>

        <SeletorPlanejamento />

        {/* Escolher o mês */}
        <View style={estilos.linhaMes}>
          <SeletorMes valor={mes} aoMudar={setMes} />
          {!ehMesAtual && (
            <Pressable onPress={() => setMes(mesAnoAtual())} hitSlop={8}>
              <Text style={estilos.voltarHoje}>Voltar para hoje</Text>
            </Pressable>
          )}
        </View>

        {dados.categorias.length === 0 ? (
          /* ---------- Nenhuma categoria ainda ---------- */
          <Cartao style={estilos.vazio}>
            <Text style={estilos.vazioTitulo}>Comece criando suas categorias</Text>
            <Text style={estilos.vazioTexto}>
              Crie categorias como Mercado, Farmácia ou Lazer e diga quanto você costuma gastar
              por mês. O app usa esse valor para prever os próximos meses, e você vai lançando o
              que gastou de verdade.
            </Text>
            <Pressable onPress={() => setCategoriaEditando(null)} style={estilos.botaoGrande}>
              <Text style={estilos.botaoGrandeTexto}>+ Criar categoria</Text>
            </Pressable>
          </Cartao>
        ) : (
          <>
            {/* ---------- Resumo do mês ---------- */}
            <Cartao>
              <Text style={estilos.resumoRotulo}>Gasto em {rotuloMes(mes)}</Text>
              <Text style={estilos.resumoValor}>
                {formatarMoeda(totalReal, moeda)}
                <Text style={estilos.resumoDe}> de {formatarMoeda(totalOrcado, moeda)}</Text>
              </Text>
              <BarraProgresso usado={totalReal} limite={totalOrcado} />
              <Text
                style={[
                  estilos.resumoRestante,
                  { color: restante < 0 ? CORES.negativo : CORES.primaria },
                ]}
              >
                {restante >= 0
                  ? `Ainda pode gastar ${formatarMoeda(restante, moeda)}`
                  : `Passou ${formatarMoeda(-restante, moeda)} do orçamento`}
              </Text>
            </Cartao>

            {/* ---------- Categorias ---------- */}
            <Text style={estilos.secao}>Categorias</Text>
            {categoriasDoMes.map((cat) => {
              const real = totalGastoNoMes(dados, cat.id, mes);
              const arquivada = categoriaArquivadaNoMes(cat, mes);
              const orcamento = arquivada ? 0 : cat.orcamento;
              const falta = orcamento - real;
              const gastosDoMes = dados.gastos.filter(
                (g) => g.categoriaId === cat.id && g.mesAno === mes
              );
              const estaAberta = aberta === cat.id;

              return (
                <Cartao key={cat.id} style={estilos.categoria}>
                  <Pressable onPress={() => setAberta(estaAberta ? null : cat.id)}>
                    <View style={estilos.categoriaTopo}>
                      <Text style={estilos.categoriaNome} numberOfLines={1}>
                        {cat.nome}
                        {arquivada ? ' (arquivada)' : ''}
                      </Text>
                      <Text style={estilos.categoriaValores}>
                        {formatarMoeda(real, moeda)}
                        <Text style={estilos.categoriaDe}>
                          {' '}
                          / {formatarMoeda(orcamento, moeda)}
                        </Text>
                      </Text>
                    </View>
                    <BarraProgresso usado={real} limite={orcamento} />
                    <View style={estilos.categoriaRodape}>
                      <Text
                        style={[
                          estilos.categoriaFalta,
                          { color: falta < 0 ? CORES.negativo : CORES.textoSecundario },
                        ]}
                      >
                        {falta >= 0
                          ? `Faltam ${formatarMoeda(falta, moeda)}`
                          : `Passou ${formatarMoeda(-falta, moeda)}`}
                      </Text>
                      <Text style={estilos.categoriaQtd}>
                        {gastosDoMes.length} {gastosDoMes.length === 1 ? 'gasto' : 'gastos'}{' '}
                        {estaAberta ? '▲' : '▼'}
                      </Text>
                    </View>
                  </Pressable>

                  {/* Gastos da categoria (quando aberta) */}
                  {estaAberta && (
                    <View style={estilos.listaGastos}>
                      {gastosDoMes.length === 0 ? (
                        <Text style={estilos.semGastos}>Nenhum gasto lançado neste mês.</Text>
                      ) : (
                        gastosDoMes.map((g) => (
                          <View key={g.id} style={estilos.gasto}>
                            <Text style={estilos.gastoNome} numberOfLines={1}>
                              {g.descricao || cat.nome}
                            </Text>
                            <Text style={estilos.gastoValor}>{formatarMoeda(g.valor, moeda)}</Text>
                            <Pressable
                              onPress={() =>
                                confirmarExclusaoGasto(g.id, g.descricao || cat.nome)
                              }
                              hitSlop={10}
                            >
                              <Text style={estilos.excluir}>Excluir</Text>
                            </Pressable>
                          </View>
                        ))
                      )}
                      {!arquivada && (
                        <View style={estilos.acoesCategoria}>
                          <Pressable
                            onPress={() => setNovoGastoEm(cat.id)}
                            style={estilos.botaoPequeno}
                          >
                            <Text style={estilos.botaoPequenoTexto}>+ Gasto em {cat.nome}</Text>
                          </Pressable>
                          <Pressable onPress={() => setCategoriaEditando(cat)} hitSlop={8}>
                            <Text style={estilos.editarCategoria}>✎ Editar categoria</Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  )}
                </Cartao>
              );
            })}

            <Pressable onPress={() => setCategoriaEditando(null)} style={estilos.botaoCategoria}>
              <Text style={estilos.botaoCategoriaTexto}>+ Nova categoria</Text>
            </Pressable>

            {/* Categorias arquivadas (o histórico delas continua no caixa) */}
            {arquivadas.length > 0 && (
              <View style={estilos.arquivadas}>
                <Text style={estilos.arquivadasTitulo}>Arquivadas</Text>
                {arquivadas.map((cat) => (
                  <View key={cat.id} style={estilos.arquivadaLinha}>
                    <Text style={estilos.arquivadaNome} numberOfLines={1}>
                      {cat.nome}
                    </Text>
                    <Pressable onPress={() => reativarCategoria(cat.id)} hitSlop={8}>
                      <Text style={estilos.reativar}>Reativar</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <Text style={estilos.explicacao}>
              Nos meses futuros, a projeção usa o orçamento de cada categoria. No mês atual,
              usa o orçamento ou o que você já gastou, se tiver passado dele. Depois que o mês
              acaba, entra o valor real.
            </Text>
          </>
        )}
      </ScrollView>

      <ModalGasto
        visivel={novoGastoEm !== undefined}
        categoriaInicial={novoGastoEm ?? null}
        mes={mes}
        aoFechar={() => setNovoGastoEm(undefined)}
      />
      <ModalCategoria
        visivel={categoriaEditando !== undefined}
        categoria={categoriaEditando ?? null}
        aoFechar={() => setCategoriaEditando(undefined)}
      />
    </SafeAreaView>
  );
}

// ============================================================
// Barra de progresso (verde até o limite, coral se passar)
// ============================================================

function BarraProgresso(props: { usado: number; limite: number }) {
  const proporcao = props.limite > 0 ? props.usado / props.limite : props.usado > 0 ? 1 : 0;
  const passou = props.usado > props.limite;
  return (
    <View style={estilos.barraTrilho}>
      <View
        style={[
          estilos.barra,
          {
            width: `${Math.min(100, Math.round(proporcao * 100))}%`,
            backgroundColor: passou ? CORES.negativo : CORES.primaria,
          },
        ]}
      />
    </View>
  );
}

// ============================================================
// Janela: lançar um gasto
// ============================================================

function ModalGasto(props: {
  visivel: boolean;
  categoriaInicial: string | null;
  mes: MesAno;
  aoFechar: () => void;
}) {
  const { dados, adicionarGasto } = useDados();
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [valorTexto, setValorTexto] = useState('');
  const [descricao, setDescricao] = useState('');

  // Só as categorias que estão ativas no mês do gasto
  const categoriasAtivas = dados.categorias.filter(
    (c) => !categoriaArquivadaNoMes(c, props.mes)
  );

  function aoAbrir() {
    setCategoriaId(props.categoriaInicial ?? categoriasAtivas[0]?.id ?? null);
    setValorTexto('');
    setDescricao('');
  }

  function salvar() {
    const valor = converterTextoParaNumero(valorTexto);
    if (categoriaId === null) {
      Alert.alert('Escolha a categoria', 'Toque numa categoria (ex.: Mercado).');
      return;
    }
    if (valor === null || valor <= 0) {
      Alert.alert('Valor inválido', 'Digite um valor maior que zero.');
      return;
    }
    adicionarGasto({ categoriaId, descricao: descricao.trim(), valor, mesAno: props.mes });
    props.aoFechar();
  }

  return (
    <Modal
      visible={props.visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={aoAbrir}
      onRequestClose={props.aoFechar}
    >
      <View style={estilos.modal}>
        <View style={estilos.modalBarra}>
          <Pressable onPress={props.aoFechar} hitSlop={10} style={estilos.modalLado}>
            <Text style={estilos.modalCancelar} numberOfLines={1}>
              Cancelar
            </Text>
          </Pressable>
          <Text style={estilos.modalTitulo}>Novo gasto</Text>
          <View style={estilos.modalLado} />
        </View>

        <ScrollView contentContainerStyle={estilos.modalConteudo} keyboardShouldPersistTaps="handled">
          <Cartao style={estilos.cartaoValor}>
            <Text style={estilos.rotuloCentro}>Quanto você gastou?</Text>
            <CampoValor
              texto={valorTexto}
              aoMudar={setValorTexto}
              moeda={dados.moeda}
              grande
            />
            <Text style={estilos.mesDoGasto}>em {rotuloMes(props.mes)}</Text>
          </Cartao>

          <Cartao>
            <Text style={estilos.rotulo}>Categoria</Text>
            <View style={estilos.chips}>
              {categoriasAtivas.map((c) => {
                const ativo = c.id === categoriaId;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCategoriaId(c.id)}
                    style={[estilos.chip, ativo && estilos.chipAtivo]}
                  >
                    <Text style={[estilos.chipTexto, ativo && estilos.chipTextoAtivo]}>
                      {c.nome}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Cartao>

          <Cartao>
            <Text style={estilos.rotulo}>Onde? (opcional)</Text>
            <TextInput
              value={descricao}
              onChangeText={setDescricao}
              placeholder="Ex.: Lidl, Delhaize, Farmácia..."
              placeholderTextColor="#B9C2BB"
              style={estilos.input}
            />
          </Cartao>

          <Pressable
            onPress={salvar}
            style={({ pressed }) => [estilos.botaoSalvar, pressed && { opacity: 0.85 }]}
          >
            <Text style={estilos.botaoSalvarTexto}>Salvar gasto</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ============================================================
// Janela: criar ou editar uma categoria
// ============================================================

function ModalCategoria(props: {
  visivel: boolean;
  categoria: CategoriaGasto | null;
  aoFechar: () => void;
}) {
  const { dados, adicionarCategoria, editarCategoria, removerCategoria, arquivarCategoria } =
    useDados();
  const [nome, setNome] = useState('');
  const [orcamentoTexto, setOrcamentoTexto] = useState('');
  const editando = props.categoria !== null;

  function aoAbrir() {
    setNome(props.categoria?.nome ?? '');
    setOrcamentoTexto(props.categoria ? formatarNumero(props.categoria.orcamento) : '');
  }

  function salvar() {
    const orcamento = converterTextoParaNumero(orcamentoTexto) ?? 0;
    if (nome.trim() === '') {
      Alert.alert('Falta o nome', 'Dê um nome à categoria (ex.: Mercado).');
      return;
    }
    const novo = { nome: nome.trim(), orcamento };
    if (props.categoria) editarCategoria(props.categoria.id, novo);
    else adicionarCategoria(novo);
    props.aoFechar();
  }

  function excluir() {
    const cat = props.categoria;
    if (!cat) return;
    const temGastos = dados.gastos.some((g) => g.categoriaId === cat.id);

    // Sem gastos lançados: pode apagar sem mudar nada no caixa
    if (!temGastos) {
      Alert.alert('Excluir categoria', `Excluir "${cat.nome}"?`, [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            removerCategoria(cat.id);
            props.aoFechar();
          },
        },
      ]);
      return;
    }

    // Com gastos: arquivar guarda o histórico (o caixa dos meses passados não muda)
    Alert.alert(
      'Arquivar categoria',
      `"${cat.nome}" tem gastos lançados. Arquivando, ela some a partir deste mês, mas os gastos antigos continuam contando no caixa.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir tudo',
          style: 'destructive',
          onPress: () => {
            removerCategoria(cat.id);
            props.aoFechar();
          },
        },
        {
          text: 'Arquivar',
          onPress: () => {
            arquivarCategoria(cat.id);
            props.aoFechar();
          },
        },
      ]
    );
  }

  return (
    <Modal
      visible={props.visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onShow={aoAbrir}
      onRequestClose={props.aoFechar}
    >
      <View style={estilos.modal}>
        <View style={estilos.modalBarra}>
          <Pressable onPress={props.aoFechar} hitSlop={10} style={estilos.modalLado}>
            <Text style={estilos.modalCancelar} numberOfLines={1}>
              Cancelar
            </Text>
          </Pressable>
          <Text style={estilos.modalTitulo}>
            {editando ? 'Editar categoria' : 'Nova categoria'}
          </Text>
          <View style={estilos.modalLado} />
        </View>

        <ScrollView contentContainerStyle={estilos.modalConteudo} keyboardShouldPersistTaps="handled">
          <Cartao>
            <Text style={estilos.rotulo}>Nome</Text>
            <TextInput
              value={nome}
              onChangeText={setNome}
              placeholder="Ex.: Mercado, Farmácia, Lazer"
              placeholderTextColor="#B9C2BB"
              style={estilos.input}
            />
          </Cartao>

          <Cartao style={estilos.cartaoValor}>
            <Text style={estilos.rotuloCentro}>Quanto costuma gastar por mês?</Text>
            <CampoValor
              texto={orcamentoTexto}
              aoMudar={setOrcamentoTexto}
              moeda={dados.moeda}
              grande
            />
            <Text style={estilos.mesDoGasto}>
              Esse valor é usado para prever os próximos meses.
            </Text>
          </Cartao>

          <Pressable
            onPress={salvar}
            style={({ pressed }) => [estilos.botaoSalvar, pressed && { opacity: 0.85 }]}
          >
            <Text style={estilos.botaoSalvarTexto}>
              {editando ? 'Salvar alterações' : 'Criar categoria'}
            </Text>
          </Pressable>

          {editando && (
            <Pressable onPress={excluir} style={estilos.botaoExcluirCategoria}>
              <Text style={estilos.botaoExcluirCategoriaTexto}>Arquivar ou excluir categoria</Text>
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
  conteudo: {
    paddingBottom: 130,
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
  linhaMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  voltarHoje: {
    fontSize: 13,
    fontWeight: '600',
    color: CORES.primaria,
  },
  secao: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: CORES.textoSecundario,
    textTransform: 'uppercase',
    marginTop: 24,
    marginBottom: 10,
    marginLeft: 4,
  },

  // Sem categorias
  vazio: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  vazioTitulo: {
    fontSize: 18,
    fontWeight: '800',
    color: CORES.texto,
    textAlign: 'center',
  },
  vazioTexto: {
    fontSize: 14,
    color: CORES.textoSecundario,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 8,
  },
  botaoGrande: {
    marginTop: 18,
    backgroundColor: CORES.primaria,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  botaoGrandeTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  // Resumo
  resumoRotulo: {
    fontSize: 14,
    color: CORES.textoSecundario,
  },
  resumoValor: {
    fontSize: 28,
    fontWeight: '800',
    color: CORES.texto,
    marginTop: 2,
    marginBottom: 12,
  },
  resumoDe: {
    fontSize: 16,
    fontWeight: '600',
    color: CORES.textoSecundario,
  },
  resumoRestante: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
  },

  // Barra
  barraTrilho: {
    height: 10,
    borderRadius: 5,
    backgroundColor: CORES.controle,
    overflow: 'hidden',
  },
  barra: {
    height: '100%',
    borderRadius: 5,
  },

  // Categoria
  categoria: {
    marginBottom: 12,
    padding: 16,
  },
  categoriaTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 10,
  },
  categoriaNome: {
    flex: 1,
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
  },
  categoriaValores: {
    fontSize: 15,
    fontWeight: '700',
    color: CORES.texto,
  },
  categoriaDe: {
    fontSize: 13,
    fontWeight: '500',
    color: CORES.textoSecundario,
  },
  categoriaRodape: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  categoriaFalta: {
    fontSize: 13,
    fontWeight: '600',
  },
  categoriaQtd: {
    fontSize: 12,
    color: CORES.textoSecundario,
  },
  listaGastos: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CORES.separador,
  },
  semGastos: {
    fontSize: 13,
    color: CORES.textoSecundario,
    fontStyle: 'italic',
    marginBottom: 6,
  },
  gasto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  gastoNome: {
    flex: 1,
    fontSize: 14,
    color: CORES.texto,
  },
  gastoValor: {
    fontSize: 14,
    fontWeight: '700',
    color: CORES.texto,
  },
  excluir: {
    fontSize: 12,
    color: CORES.negativo,
  },
  acoesCategoria: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  botaoPequeno: {
    backgroundColor: CORES.mentaClara,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  botaoPequenoTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: CORES.primaria,
  },
  editarCategoria: {
    fontSize: 13,
    fontWeight: '600',
    color: CORES.textoSecundario,
  },
  botaoCategoria: {
    alignSelf: 'center',
    marginTop: 6,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: CORES.mentaClara,
  },
  botaoCategoriaTexto: {
    fontSize: 15,
    fontWeight: '700',
    color: CORES.primaria,
  },
  explicacao: {
    fontSize: 12,
    color: CORES.textoSecundario,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 20,
  },
  arquivadas: {
    marginTop: 20,
    paddingHorizontal: 4,
  },
  arquivadasTitulo: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: CORES.textoSecundario,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  arquivadaLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CORES.separador,
  },
  arquivadaNome: {
    flex: 1,
    fontSize: 15,
    color: CORES.textoSecundario,
  },
  reativar: {
    fontSize: 15,
    fontWeight: '600',
    color: CORES.primaria,
  },

  // Janelas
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
  modalLado: {
    flex: 1, // os dois lados ocupam o mesmo espaço e o título fica no meio
  },
  modalTitulo: {
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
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
  rotuloCentro: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  mesDoGasto: {
    fontSize: 13,
    color: CORES.primaria,
    fontWeight: '600',
    textAlign: 'center',
  },
  rotulo: {
    fontSize: 13,
    color: CORES.textoSecundario,
    marginBottom: 6,
  },
  input: {
    fontSize: 17,
    color: CORES.texto,
    paddingVertical: 6,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: CORES.controle,
  },
  chipAtivo: {
    backgroundColor: CORES.primaria,
  },
  chipTexto: {
    fontSize: 14,
    fontWeight: '600',
    color: CORES.texto,
  },
  chipTextoAtivo: {
    color: '#FFFFFF',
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
  botaoExcluirCategoria: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  botaoExcluirCategoriaTexto: {
    fontSize: 15,
    fontWeight: '600',
    color: CORES.negativo,
  },
});