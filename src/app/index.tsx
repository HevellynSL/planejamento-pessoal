// ============================================================
// index.tsx — Tela "Visão Geral"
// Seletor de planejamento, cartão principal com o caixa,
// resumo do mês e gráfico de barras dos próximos 12 meses.
// ============================================================

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CartaoBackup } from '../components/CartaoBackup';
import { ModalCaixa } from '../components/ModalCaixa';
import { BANDEIRAS, SeletorPlanejamento } from '../components/SeletorPlanejamento';
import {
  Cartao,
  CORES,
  DEGRADE_MENTA,
  SOMBRA,
  TituloSecao,
} from '../components/ui';
import { useDados } from '../DadosContext';
import { formatarMoeda } from '../format';
import { calcularCaixaAgora, categoriaArquivadaNoMes } from '../projection';
import { CodigoMoeda, ProjecaoMes } from '../types';

export default function TelaVisaoGeral() {
  const { dados, carregando, projecao, estaPago } = useDados();
  const moeda = dados.moeda;

  // Janela para atualizar o caixa
  const [editandoSaldo, setEditandoSaldo] = useState(false);

  if (carregando || projecao.length === 0) {
    return (
      <SafeAreaView style={estilos.tela} edges={['top']}>
        <Text style={estilos.titulo}>Visão Geral</Text>
        <Text style={estilos.legenda}>Carregando...</Text>
      </SafeAreaView>
    );
  }

  const mesAtual = projecao[0];
  const ultimoMes = projecao[projecao.length - 1];

  // Caixa "vivo": começa no valor informado (ou no que sobrou do mês
  // anterior) e muda quando você marca uma conta como paga, uma receita
  // como recebida ou lança um gasto do mês.
  const agora = calcularCaixaAgora(dados, mesAtual);
  const caixaAtual = agora.caixa;

  // Quanto o caixa ainda vai mudar até o fim do mês
  const restoDoMes = mesAtual.saldoFinal - caixaAtual;
  const sobraPositiva = restoDoMes >= 0;

  // Recebido: o que já entrou este mês (vai aumentando a cada receita recebida)
  const recebidoNoMes = agora.jaNoCaixaEntradas + agora.recebidos;
  const recorrentesPendentes = agora.pendentes.recorrentes;
  const extrasPendentes = agora.pendentes.extras;
  const somaItens = (lista: { valor: number }[]) =>
    lista.reduce((soma, item) => soma + item.valor, 0);

  // Quanto das dívidas deste mês já foi pago (caixinhas em Lançamentos)
  const dividasDoMes = [...mesAtual.itens.recorrentes, ...mesAtual.itens.extras];
  const totalDividasDoMes = dividasDoMes.reduce((soma, item) => soma + item.valor, 0);
  const jaPago = dividasDoMes
    .filter((item) => item.jaNoCaixa || estaPago(item.id, mesAtual.mesAno))
    .reduce((soma, item) => soma + item.valor, 0);
  const faltaPagar = Math.max(0, totalDividasDoMes - jaPago);
  const progressoPago = totalDividasDoMes > 0 ? Math.min(1, jaPago / totalDividasDoMes) : 0;

  // Gastos do mês: quanto já foi gasto de verdade x orçamento
  const categoriasDoMes = dados.categorias.filter(
    (c) => !categoriaArquivadaNoMes(c, mesAtual.mesAno)
  );
  const orcadoMes = categoriasDoMes.reduce((s, c) => s + c.orcamento, 0);
  const gastoRealMes = dados.gastos
    .filter((g) => g.mesAno === mesAtual.mesAno)
    .reduce((s, g) => s + g.valor, 0);

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <ScrollView contentContainerStyle={estilos.conteudo} showsVerticalScrollIndicator={false}>
        {/* ---------- Cabeçalho ---------- */}
        <Text style={estilos.subtitulo}>Seu planejamento</Text>
        <Text style={estilos.titulo}>Visão Geral</Text>

        {/* ---------- Planejamentos (ex.: Meu €, Sogros R$) ---------- */}
        <SeletorPlanejamento />

        {/* ---------- Cartão principal (degradê menta) ---------- */}
        <View style={estilos.hero}>
          <Text style={estilos.heroRotulo}>
            {BANDEIRAS[moeda]} Caixa atual · {dados.nome}
          </Text>

          <Pressable onPress={() => setEditandoSaldo(true)}>
            <Text style={estilos.heroValor} adjustsFontSizeToFit numberOfLines={1}>
              {formatarMoeda(caixaAtual, moeda)}
            </Text>


            <View style={estilos.heroRodape}>
              <View style={estilos.chip}>
                <Text style={[estilos.chipTexto, !sobraPositiva && { color: CORES.negativo }]}>
                  {sobraPositiva ? '↑' : '↓'} {formatarMoeda(restoDoMes, moeda)} até o fim do
                  mês
                </Text>
              </View>
              <Text style={estilos.heroEditar}>Toque para atualizar</Text>
            </View>
          </Pressable>
        </View>

        {/* ---------- Entradas e saídas do mês ---------- */}
        <TituloSecao>Este mês · {mesAtual.rotulo}</TituloSecao>
        <View style={estilos.linhaBlocos}>
          <BlocoValor
            rotulo="Recebido"
            valor={formatarMoeda(recebidoNoMes, moeda)}
            seta="↓"
            corFundo={CORES.mentaClara}
            corTexto={CORES.positivo}
          />
          <BlocoValor
            rotulo="Falta pagar"
            valor={formatarMoeda(agora.aindaSair, moeda)}
            seta="↑"
            corFundo={CORES.negativoClaro}
            corTexto={CORES.negativo}
          />
        </View>

        {/* ---------- Saídas do mês ---------- */}
        <TituloSecao>Falta pagar</TituloSecao>
        <Cartao>
          <LinhaDivida
            rotulo="Recorrentes"
            detalhe={`${recorrentesPendentes.length} ${
              recorrentesPendentes.length === 1 ? 'conta fixa' : 'contas fixas'
            }`}
            valor={formatarMoeda(somaItens(recorrentesPendentes), moeda)}
          />
          <LinhaDivida
            rotulo="Extras"
            detalhe={`${extrasPendentes.length} ${
              extrasPendentes.length === 1 ? 'parcela/compra' : 'parcelas/compras'
            }`}
            valor={formatarMoeda(somaItens(extrasPendentes), moeda)}
          />
          {categoriasDoMes.length > 0 && (
            <LinhaDivida
              rotulo="Gastos do mês"
              detalhe={`${formatarMoeda(gastoRealMes, moeda)} gastos de ${formatarMoeda(
                orcadoMes,
                moeda
              )}`}
              valor={formatarMoeda(agora.pendentes.variaveis, moeda)}
            />
          )}
          <View style={estilos.totalDividas}>
            <Text style={estilos.totalDividasRotulo}>Total que falta pagar</Text>
            <Text style={estilos.totalDividasValor}>{formatarMoeda(agora.aindaSair, moeda)}</Text>
          </View>

          {/* Contas já pagas x falta pagar (recorrentes + extras) */}
          {totalDividasDoMes > 0 && (
            <View style={estilos.pagamento}>
              <View style={estilos.barraPagoTrilho}>
                <View
                  style={[estilos.barraPago, { width: `${Math.round(progressoPago * 100)}%` }]}
                />
              </View>
              <View style={estilos.pagamentoLinha}>
                <Text style={estilos.pagoTexto}>
                  ✓ Contas pagas {formatarMoeda(jaPago, moeda)}
                </Text>
                <Text style={estilos.faltaTexto}>
                  Falta {formatarMoeda(faltaPagar, moeda)}
                </Text>
              </View>
            </View>
          )}
        </Cartao>

        <Cartao style={estilos.cartaoFimMes}>
          {/* flex: 1 = o texto da esquerda quebra linha, o valor fica inteiro */}
          <View style={{ flex: 1 }}>
            <Text style={estilos.legendaForte}>Caixa no fim do mês</Text>
            <Text style={estilos.legenda}>Previsão com tudo o que entra e sai no mês</Text>
          </View>
          <Text
            style={[
              estilos.valorFimMes,
              mesAtual.saldoFinal < 0 && { color: CORES.negativo },
            ]}
            numberOfLines={1}
          >
            {formatarMoeda(mesAtual.saldoFinal, moeda)}
          </Text>
        </Cartao>

        {/* ---------- Gráfico 12 meses ---------- */}
        <TituloSecao>Próximos 12 meses</TituloSecao>
        <Cartao>
          <GraficoBarras projecao={projecao} moeda={moeda} />
          <View style={estilos.rodapeGrafico}>
            <Text style={estilos.legenda}>Caixa em {ultimoMes.rotulo}</Text>
            <Text
              style={[
                estilos.valorFinalGrafico,
                ultimoMes.saldoFinal < 0 && { color: CORES.negativo },
              ]}
            >
              {formatarMoeda(ultimoMes.saldoFinal, moeda)}
            </Text>
          </View>
        </Cartao>

        <Text style={estilos.dicaRodape}>
          Dica: toque no ✎ do planejamento lá em cima para renomear, mudar a moeda ou
          excluir.
        </Text>

        {/* ---------- Backup ---------- */}
        <CartaoBackup />
      </ScrollView>

      <ModalCaixa visivel={editandoSaldo} aoFechar={() => setEditandoSaldo(false)} />
    </SafeAreaView>
  );
}

// ============================================================
// Bloco de valor (Entradas / Saídas)
// ============================================================

function BlocoValor(props: {
  rotulo: string;
  valor: string;
  seta: string;
  corFundo: string;
  corTexto: string;
}) {
  return (
    <Cartao style={estilos.bloco}>
      <View style={[estilos.blocoIcone, { backgroundColor: props.corFundo }]}>
        <Text style={[estilos.blocoSeta, { color: props.corTexto }]}>{props.seta}</Text>
      </View>
      <Text style={estilos.blocoRotulo}>{props.rotulo}</Text>
      <Text style={estilos.blocoValor} adjustsFontSizeToFit numberOfLines={1}>
        {props.valor}
      </Text>
    </Cartao>
  );
}

// ============================================================
// Linha do cartão de dívidas
// ============================================================

function LinhaDivida(props: { rotulo: string; detalhe: string; valor: string }) {
  return (
    <View style={estilos.linhaDivida}>
      <View>
        <Text style={estilos.linhaDividaRotulo}>{props.rotulo}</Text>
        <Text style={estilos.legenda}>{props.detalhe}</Text>
      </View>
      <Text style={estilos.linhaDividaValor}>{props.valor}</Text>
    </View>
  );
}

// ============================================================
// Gráfico de barras verticais (toque numa barra para ver o valor)
// ============================================================

const ALTURA_GRAFICO = 150;

function GraficoBarras(props: { projecao: ProjecaoMes[]; moeda: CodigoMoeda }) {
  const [selecionado, setSelecionado] = useState(props.projecao.length - 1);
  const mesSelecionado = props.projecao[Math.min(selecionado, props.projecao.length - 1)];

  // Escala: espaço para valores positivos (acima) e negativos (abaixo da linha zero)
  const maiorPositivo = Math.max(0, ...props.projecao.map((m) => m.saldoFinal));
  const maiorNegativo = Math.max(0, ...props.projecao.map((m) => -m.saldoFinal));
  const amplitude = Math.max(1, maiorPositivo + maiorNegativo);
  const alturaPositiva = (maiorPositivo / amplitude) * ALTURA_GRAFICO;

  return (
    <View>
      {/* Valor do mês selecionado */}
      <Text style={estilos.graficoMes}>{mesSelecionado.rotulo}</Text>
      <Text
        style={[
          estilos.graficoValor,
          mesSelecionado.saldoFinal < 0 && { color: CORES.negativo },
        ]}
      >
        {formatarMoeda(mesSelecionado.saldoFinal, props.moeda)}
      </Text>

      {/* Barras */}
      <View style={estilos.graficoArea}>
        {props.projecao.map((mes, indice) => {
          const ativo = indice === selecionado;
          const negativo = mes.saldoFinal < 0;
          const altura = Math.max(4, (Math.abs(mes.saldoFinal) / amplitude) * ALTURA_GRAFICO);
          const cor = negativo
            ? ativo ? CORES.negativo : CORES.negativoClaro
            : ativo ? CORES.primaria : CORES.menta;

          return (
            <Pressable
              key={mes.mesAno}
              onPress={() => setSelecionado(indice)}
              style={estilos.graficoColuna}
              hitSlop={4}
            >
              <View style={{ height: ALTURA_GRAFICO, width: '100%' }}>
                <View
                  style={[
                    estilos.barra,
                    { backgroundColor: cor, height: altura },
                    negativo
                      ? { top: alturaPositiva }
                      : { bottom: ALTURA_GRAFICO - alturaPositiva },
                  ]}
                />
              </View>
              <Text style={[estilos.graficoRotulo, ativo && estilos.graficoRotuloAtivo]}>
                {mes.rotulo.slice(0, 3)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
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
  subtitulo: {
    fontSize: 15,
    color: CORES.textoSecundario,
    marginTop: 8,
  },
  titulo: {
    fontSize: 34,
    fontWeight: '800',
    color: CORES.texto,
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  legenda: {
    fontSize: 13,
    color: CORES.textoSecundario,
    marginTop: 2,
  },
  dicaRodape: {
    fontSize: 12,
    color: CORES.textoSecundario,
    textAlign: 'center',
    marginTop: 24,
    lineHeight: 18,
  },
  legendaForte: {
    fontSize: 15,
    fontWeight: '600',
    color: CORES.texto,
  },

  // Cartão principal
  hero: {
    borderRadius: 26,
    padding: 22,
    backgroundColor: CORES.menta,
    experimental_backgroundImage: DEGRADE_MENTA,
    ...SOMBRA,
  },
  heroRotulo: {
    fontSize: 15,
    fontWeight: '600',
    color: '#24574A',
  },
  heroValor: {
    fontSize: 42,
    fontWeight: '800',
    color: CORES.texto,
    letterSpacing: -1,
    marginTop: 6,
  },
  heroRodape: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: CORES.primaria,
  },
  heroEditar: {
    fontSize: 12,
    color: '#24574A',
    opacity: 0.8,
  },

  // Blocos Entradas / Saídas
  linhaBlocos: {
    flexDirection: 'row',
    gap: 12,
  },
  bloco: {
    flex: 1,
    padding: 16,
  },
  blocoIcone: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  blocoSeta: {
    fontSize: 18,
    fontWeight: '800',
  },
  blocoRotulo: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  blocoValor: {
    fontSize: 20,
    fontWeight: '800',
    color: CORES.texto,
    marginTop: 2,
  },
  linhaDivida: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  linhaDividaRotulo: {
    fontSize: 15,
    fontWeight: '600',
    color: CORES.texto,
  },
  linhaDividaValor: {
    fontSize: 15,
    fontWeight: '700',
    color: CORES.negativo,
  },
  totalDividas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: CORES.negativoClaro,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  totalDividasRotulo: {
    fontSize: 15,
    fontWeight: '700',
    color: CORES.texto,
  },
  totalDividasValor: {
    fontSize: 17,
    fontWeight: '800',
    color: CORES.negativo,
  },
  pagamento: {
    marginTop: 14,
  },
  barraPagoTrilho: {
    height: 8,
    borderRadius: 4,
    backgroundColor: CORES.controle,
    overflow: 'hidden',
  },
  barraPago: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: CORES.primaria,
  },
  pagamentoLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  pagoTexto: {
    fontSize: 13,
    fontWeight: '700',
    color: CORES.primaria,
  },
  faltaTexto: {
    fontSize: 13,
    fontWeight: '600',
    color: CORES.textoSecundario,
  },
  cartaoFimMes: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  valorFimMes: {
    flexShrink: 0, // o valor nunca é espremido nem quebra em duas linhas
    fontSize: 18,
    fontWeight: '800',
    color: CORES.primaria,
  },

  // Gráfico
  graficoMes: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  graficoValor: {
    fontSize: 24,
    fontWeight: '800',
    color: CORES.texto,
    marginBottom: 16,
  },
  graficoArea: {
    flexDirection: 'row',
    gap: 6,
  },
  graficoColuna: {
    flex: 1,
    alignItems: 'center',
  },
  barra: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderRadius: 6,
  },
  graficoRotulo: {
    fontSize: 10,
    color: CORES.textoSecundario,
    marginTop: 6,
  },
  graficoRotuloAtivo: {
    color: CORES.primaria,
    fontWeight: '800',
  },
  rodapeGrafico: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: CORES.separador,
  },
  valorFinalGrafico: {
    fontSize: 16,
    fontWeight: '800',
    color: CORES.primaria,
  },
});