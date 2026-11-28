// ============================================================
// linha-do-tempo.tsx — Tela "Linha do Tempo"
// Detalhamento mês a mês: saldo do mês anterior, entradas,
// saídas recorrentes, saídas extras, gastos do mês e saldo final.
// Toque em um mês para ver os itens que compõem cada total.
//
// "Meses anteriores": o histórico dos meses que já terminaram.
// - ✓ Fechado: não muda mais
// - Em aberto: ainda pode mudar (ex.: você lança um gasto atrasado)
//
// Tocar em "Gastos do mês ›" abre a aba Gastos já naquele mês,
// para ver cada compra (Lidl, farmácia...).
// ============================================================

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SeletorPlanejamento } from '../components/SeletorPlanejamento';
import { Cartao, CORES } from '../components/ui';
import { useDados } from '../DadosContext';
import { formatarMoeda } from '../format';
import { pedirMesDosGastos } from '../navegacaoGastos';
import { arredondar, mesEstaFechado, somar } from '../projection';
import { CodigoMoeda, ItemDoMes, ProjecaoMes } from '../types';

export default function TelaLinhaDoTempo() {
  const { dados, carregando, projecao } = useDados();
  const moeda = dados.moeda;

  // Meses abertos (mostrando os itens). O mês atual começa aberto.
  const [abertos, setAbertos] = useState<string[]>(() =>
    projecao.length > 0 ? [projecao[0].mesAno] : []
  );

  // Histórico (meses que já terminaram), do mais antigo ao mais recente
  const [verAnteriores, setVerAnteriores] = useState(false);
  const historico = dados.historico.filter(
    (m) => !projecao.some((p) => p.mesAno === m.mesAno)
  );

  function alternar(mesAno: string) {
    setAbertos((atual) =>
      atual.includes(mesAno) ? atual.filter((m) => m !== mesAno) : [...atual, mesAno]
    );
  }

  return (
    <SafeAreaView style={estilos.tela} edges={['top']}>
      <ScrollView contentContainerStyle={estilos.conteudo} showsVerticalScrollIndicator={false}>
        <Text style={estilos.subtitulo}>Mês a mês</Text>
        <Text style={estilos.titulo}>Linha do Tempo</Text>

        <SeletorPlanejamento />

        {/* Meses anteriores (histórico) */}
        {!carregando && historico.length > 0 && (
          <>
            <Pressable
              onPress={() => setVerAnteriores(!verAnteriores)}
              style={estilos.botaoAnteriores}
              hitSlop={6}
            >
              <Text style={estilos.botaoAnterioresTexto}>
                {verAnteriores ? 'Ocultar' : 'Ver'} meses anteriores ({historico.length}){' '}
                {verAnteriores ? '▼' : '▲'}
              </Text>
            </Pressable>
            {verAnteriores &&
              historico.map((mes) => {
                const fechado = mesEstaFechado(dados, mes.mesAno);
                return (
                  <ItemLinhaDoTempo
                    key={`h-${mes.mesAno}`}
                    mes={mes}
                    moeda={moeda}
                    ehMesAtual={false}
                    ehUltimo={false}
                    etiqueta={fechado ? '✓ FECHADO' : 'EM ABERTO'}
                    passado
                    aberto={abertos.includes(mes.mesAno)}
                    aoTocar={() => alternar(mes.mesAno)}
                  />
                );
              })}
          </>
        )}

        {carregando ? (
          <Text style={estilos.itemTexto}>Carregando...</Text>
        ) : (
          projecao.map((mes, indice) => (
            <ItemLinhaDoTempo
              key={mes.mesAno}
              mes={mes}
              moeda={moeda}
              ehMesAtual={indice === 0}
              ehUltimo={indice === projecao.length - 1}
              aberto={abertos.includes(mes.mesAno)}
              aoTocar={() => alternar(mes.mesAno)}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ============================================================
// Um mês: bolinha + linha vertical à esquerda, cartão à direita
// ============================================================

function ItemLinhaDoTempo(props: {
  mes: ProjecaoMes;
  moeda: CodigoMoeda;
  ehMesAtual: boolean;
  ehUltimo: boolean;
  aberto: boolean;
  aoTocar: () => void;
  /** Texto pequeno abaixo do mês (ex.: "✓ FECHADO"). */
  etiqueta?: string;
  /** Mês que já terminou (aparece mais apagado). */
  passado?: boolean;
}) {
  const { dados } = useDados();
  const moeda = props.moeda;
  // Mostra o mês completo, sem a parte de "já estava no caixa"
  const mes = mesCompleto(
    props.mes,
    props.mes.mesAno === dados.mesReferencia ? dados.gastosJaNoCaixa : {}
  );
  const router = useRouter();
  const negativo = mes.saldoFinal < 0;

  /** Abre a aba Gastos já no mês deste cartão. */
  function abrirGastos() {
    pedirMesDosGastos(mes.mesAno); // deixa o recado com o mês
    router.navigate('/gastos'); // muda para a aba Gastos
  }
  const sobraPositiva = mes.sobraDoMes >= 0;

  return (
    <View style={estilos.item}>
      {/* Trilho da linha do tempo */}
      <View style={estilos.trilho}>
        <View
          style={[
            estilos.ponto,
            props.ehMesAtual && estilos.pontoAtual,
            props.passado && estilos.pontoPassado,
            negativo && { borderColor: CORES.negativo },
          ]}
        />
        {!props.ehUltimo && <View style={estilos.linhaVertical} />}
      </View>

      {/* Cartão do mês */}
      <Cartao style={estilos.cartao}>
        <Pressable onPress={props.aoTocar} style={estilos.cabecalho}>
          <View>
            <Text style={[estilos.mesNome, props.passado && estilos.mesNomePassado]}>
              {mes.rotulo}
            </Text>
            {props.ehMesAtual && <Text style={estilos.etiqueta}>ESTE MÊS</Text>}
            {props.etiqueta && (
              <Text style={[estilos.etiqueta, estilos.etiquetaPassado]}>{props.etiqueta}</Text>
            )}
          </View>
          <View style={estilos.cabecalhoDireita}>
            <Text style={[estilos.saldoFinal, negativo && { color: CORES.negativo }]}>
              {formatarMoeda(mes.saldoFinal, moeda)}
            </Text>
            <View
              style={[
                estilos.chipSobra,
                { backgroundColor: sobraPositiva ? CORES.mentaClara : CORES.negativoClaro },
              ]}
            >
              <Text
                style={[
                  estilos.chipSobraTexto,
                  { color: sobraPositiva ? CORES.positivo : CORES.negativo },
                ]}
              >
                {sobraPositiva ? '+' : ''}
                {formatarMoeda(mes.sobraDoMes, moeda)}
              </Text>
            </View>
          </View>
        </Pressable>

        <View style={estilos.separador} />

        <Linha rotulo="Saldo do mês anterior" valor={formatarMoeda(mes.saldoAnterior, moeda)} />

        <Linha
          rotulo="Entradas"
          valor={`+ ${formatarMoeda(mes.entradas, moeda)}`}
          cor={CORES.positivo}
        />
        {props.aberto && <ListaItens itens={mes.itens.receitas} moeda={moeda} />}

        <Linha
          rotulo="Saídas recorrentes"
          valor={`− ${formatarMoeda(mes.saidasRecorrentes, moeda)}`}
          cor={CORES.negativo}
        />
        {props.aberto && <ListaItens itens={mes.itens.recorrentes} moeda={moeda} />}

        <Linha
          rotulo="Saídas extras"
          valor={`− ${formatarMoeda(mes.saidasExtras, moeda)}`}
          cor={CORES.negativo}
        />
        {props.aberto && <ListaItens itens={mes.itens.extras} moeda={moeda} />}

        {mes.itens.variaveis.length > 0 && (
          <>
            <Linha
              rotulo="Gastos do mês ›"
              valor={`− ${formatarMoeda(mes.saidasVariaveis, moeda)}`}
              cor={CORES.negativo}
              aoTocar={abrirGastos}
            />
            {props.aberto && <ListaItens itens={mes.itens.variaveis} moeda={moeda} />}
          </>
        )}

        <View style={estilos.rodape}>
          <Text style={estilos.rodapeRotulo}>
            {props.passado ? 'Saldo final do mês' : 'Saldo final projetado'}
          </Text>
          <Text style={[estilos.rodapeValor, negativo && { color: CORES.negativo }]}>
            {formatarMoeda(mes.saldoFinal, moeda)}
          </Text>
        </View>

        <Pressable onPress={props.aoTocar} hitSlop={6}>
          <Text style={estilos.verDetalhes}>
            {props.aberto ? 'Ocultar detalhes ▲' : 'Ver detalhes ▼'}
          </Text>
        </Pressable>
      </Cartao>
    </View>
  );
}

/**
 * Mês "completo", do jeito simples de ler:
 * - todas as entradas e saídas do mês aparecem nos totais
 *   (inclusive o que já tinha entrado/saído quando você informou o caixa)
 * - o "saldo do mês anterior" é ajustado para o saldo final continuar
 *   exatamente o mesmo (ele vira: saldo final − entradas + saídas)
 */
function mesCompleto(mes: ProjecaoMes, gastosJaNoCaixa: Record<string, number>): ProjecaoMes {
  const limpar = (itens: ItemDoMes[]) => itens.map((i) => ({ ...i, jaNoCaixa: false }));
  const receitas = limpar(mes.itens.receitas);
  const recorrentes = limpar(mes.itens.recorrentes);
  const extras = limpar(mes.itens.extras);
  const variaveis = mes.itens.variaveis.map((i) => {
    const jaGasto = gastosJaNoCaixa[i.id] ?? 0;
    if (jaGasto <= 0) return i;
    return {
      ...i,
      valor: arredondar(i.valor + jaGasto),
      observacao: i.observacao?.replace(' · sem o que já estava no caixa', ''),
    };
  });

  const soma = (itens: ItemDoMes[]) => somar(itens.map((i) => i.valor));
  const entradas = soma(receitas);
  const saidasRecorrentes = soma(recorrentes);
  const saidasExtras = soma(extras);
  const saidasVariaveis = soma(variaveis);
  const sobraDoMes = arredondar(entradas - saidasRecorrentes - saidasExtras - saidasVariaveis);

  return {
    ...mes,
    entradas,
    saidasRecorrentes,
    saidasExtras,
    saidasVariaveis,
    sobraDoMes,
    saldoAnterior: arredondar(mes.saldoFinal - sobraDoMes),
    itens: { receitas, recorrentes, extras, variaveis },
  };
}

/** Uma linha: rótulo à esquerda, valor à direita (com toque opcional). */
function Linha(props: { rotulo: string; valor: string; cor?: string; aoTocar?: () => void }) {
  const conteudo = (
    <>
      <Text style={[estilos.linhaRotulo, props.aoTocar && estilos.linhaRotuloLink]}>
        {props.rotulo}
      </Text>
      <Text style={[estilos.linhaValor, { color: props.cor ?? CORES.texto }]}>{props.valor}</Text>
    </>
  );
  if (props.aoTocar) {
    return (
      <Pressable
        onPress={props.aoTocar}
        hitSlop={6}
        style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.6 }]}
      >
        {conteudo}
      </Pressable>
    );
  }
  return <View style={estilos.linha}>{conteudo}</View>;
}

/** Lista dos itens de um grupo (aparece quando o mês está aberto). */
function ListaItens(props: { itens: ItemDoMes[]; moeda: CodigoMoeda }) {
  if (props.itens.length === 0) {
    return <Text style={estilos.itemVazio}>Nenhum</Text>;
  }
  return (
    <View style={estilos.itens}>
      {props.itens.map((item) => (
        <View key={item.id} style={estilos.itemLinha}>
          <Text style={[estilos.itemTexto, estilos.itemDescricao]} numberOfLines={1}>
            {item.descricao}
            {item.parcela ? `  ·  ${item.parcela}` : ''}
            {item.observacao ? `  ·  ${item.observacao}` : ''}
          </Text>
          <Text style={estilos.itemTexto}>
            {formatarMoeda(item.valor, props.moeda)}
          </Text>
        </View>
      ))}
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

  // Meses anteriores
  botaoAnteriores: {
    alignSelf: 'center',
    backgroundColor: CORES.mentaClara,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginBottom: 14,
  },
  botaoAnterioresTexto: {
    fontSize: 14,
    fontWeight: '700',
    color: CORES.primaria,
  },
  pontoPassado: {
    borderColor: '#C9D2CC',
  },
  mesNomePassado: {
    color: CORES.textoSecundario,
  },
  etiquetaPassado: {
    color: CORES.textoSecundario,
  },

  // Trilho
  item: {
    flexDirection: 'row',
    gap: 12,
  },
  trilho: {
    width: 16,
    alignItems: 'center',
  },
  ponto: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: CORES.menta,
    backgroundColor: CORES.cartao,
    marginTop: 22,
  },
  pontoAtual: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderColor: CORES.primaria,
    backgroundColor: CORES.primaria,
  },
  linhaVertical: {
    flex: 1,
    width: 2,
    backgroundColor: CORES.separador,
    marginTop: 4,
  },

  // Cartão
  cartao: {
    flex: 1,
    marginBottom: 14,
    padding: 16,
  },
  cabecalho: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cabecalhoDireita: {
    alignItems: 'flex-end',
    gap: 6,
  },
  mesNome: {
    fontSize: 20,
    fontWeight: '800',
    color: CORES.texto,
    textTransform: 'capitalize',
  },
  etiqueta: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: CORES.primaria,
    marginTop: 3,
  },
  saldoFinal: {
    fontSize: 18,
    fontWeight: '800',
    color: CORES.texto,
  },
  chipSobra: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  chipSobraTexto: {
    fontSize: 12,
    fontWeight: '700',
  },
  separador: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: CORES.separador,
    marginVertical: 12,
  },
  linha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  linhaRotulo: {
    fontSize: 14,
    color: CORES.textoSecundario,
  },
  linhaValor: {
    fontSize: 14,
    fontWeight: '600',
  },
  linhaRotuloLink: {
    color: CORES.primaria,
    fontWeight: '600',
  },
  rodape: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: CORES.fundo,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  rodapeRotulo: {
    fontSize: 14,
    fontWeight: '700',
    color: CORES.texto,
  },
  rodapeValor: {
    fontSize: 16,
    fontWeight: '800',
    color: CORES.primaria,
  },
  verDetalhes: {
    fontSize: 13,
    fontWeight: '600',
    color: CORES.primaria,
    textAlign: 'center',
    marginTop: 12,
  },

  // Itens
  itens: {
    marginLeft: 10,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: CORES.separador,
    marginBottom: 4,
  },
  itemLinha: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
    gap: 8,
  },
  itemTexto: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  itemDescricao: {
    flex: 1,
  },
  itemVazio: {
    marginLeft: 20,
    marginBottom: 4,
    fontSize: 13,
    color: CORES.textoSecundario,
    fontStyle: 'italic',
  },
});