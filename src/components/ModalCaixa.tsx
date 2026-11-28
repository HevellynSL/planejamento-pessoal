// ============================================================
// ModalCaixa.tsx — Janela para atualizar o caixa
//
// Você só digita quanto tem hoje (ex.: o saldo do banco).
//
// O que você já marcou como pago/recebido em Lançamentos e os
// gastos que já lançou na aba Gastos já saíram (ou entraram) da
// conta, então o app entende que já estão dentro desse valor e
// não conta de novo. O resto continua como "falta pagar".
// ============================================================

import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDados } from '../DadosContext';
import { converterTextoParaNumero, formatarNumero } from '../format';
import { calcularCaixaAgora, mesAnoAtual } from '../projection';
import { CampoValor, Cartao, CORES, SOMBRA } from './ui';

export function ModalCaixa(props: { visivel: boolean; aoFechar: () => void }) {
  const { dados, projecao, definirSaldoInicial, estaPago } = useDados();
  const moeda = dados.moeda;
  const mesAtual = mesAnoAtual();

  const [valorTexto, setValorTexto] = useState('');

  /** Ao abrir: preenche com o caixa de agora. */
  function aoAbrir() {
    const caixaAtual =
      projecao.length > 0 ? calcularCaixaAgora(dados, projecao[0]).caixa : dados.saldoInicial;
    setValorTexto(formatarNumero(Math.abs(caixaAtual)));
  }

  function salvar() {
    // Tudo o que está marcado como pago/recebido neste mês já está no valor do banco
    const doMes = projecao.length > 0 ? projecao[0].itens : null;
    const jaMarcados = doMes
      ? [...doMes.receitas, ...doMes.recorrentes, ...doMes.extras]
          .filter((item) => estaPago(item.id, mesAtual))
          .map((item) => item.id)
      : [];
    definirSaldoInicial(converterTextoParaNumero(valorTexto) ?? 0, jaMarcados);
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
        {/* Barra superior */}
        <View style={estilos.modalBarra}>
          <Pressable onPress={props.aoFechar} hitSlop={10} style={estilos.modalLado}>
            <Text style={estilos.modalCancelar} numberOfLines={1}>
              Cancelar
            </Text>
          </Pressable>
          <Text style={estilos.modalTitulo}>Atualizar caixa</Text>
          <View style={estilos.modalLado} />
        </View>

        <ScrollView
          contentContainerStyle={estilos.modalConteudo}
          keyboardShouldPersistTaps="handled"
        >
          {/* Valor de hoje */}
          <Cartao style={estilos.cartaoValor}>
            <Text style={estilos.rotuloCentro}>Quanto você tem hoje?</Text>
            <CampoValor texto={valorTexto} aoMudar={setValorTexto} moeda={moeda} grande />
            <Text style={estilos.dica}>Ex.: o saldo que aparece no app do banco</Text>
          </Cartao>

          <Text style={estilos.explicacao}>
            Antes de salvar, confira em Lançamentos se as contas que já saíram do banco estão
            marcadas como pagas. As que não estiverem marcadas continuam em "falta pagar".
          </Text>

          <Pressable
            onPress={salvar}
            style={({ pressed }) => [estilos.botaoSalvar, pressed && { opacity: 0.85 }]}
          >
            <Text style={estilos.botaoSalvarTexto}>Salvar caixa</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

// ============================================================
// Estilos
// ============================================================

const estilos = StyleSheet.create({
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
  rotuloCentro: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  dica: {
    fontSize: 12,
    color: CORES.textoSecundario,
    marginTop: 6,
  },
  explicacao: {
    fontSize: 13,
    color: CORES.textoSecundario,
    lineHeight: 19,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  botaoSalvar: {
    backgroundColor: CORES.primaria,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
    ...SOMBRA,
  },
  botaoSalvarTexto: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});