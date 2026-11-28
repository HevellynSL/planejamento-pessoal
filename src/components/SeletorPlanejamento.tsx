// ============================================================
// SeletorPlanejamento.tsx — Troca entre planejamentos
// Ex.: "🇪🇺 Meu planejamento"  "🇧🇷 Planejamento"  "+ Planejamento"
//
// - Toque: abre aquele planejamento
// - Toque no planejamento que já está aberto (✎): renomear,
//   mudar moeda ou excluir (segurar o dedo também funciona)
// - "+ Planejamento": cria outro planejamento (nome + moeda)
//
// Usa uma janela própria (e não Alert.prompt) para funcionar
// igual no iPhone e no Android.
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

import { useDados } from '../DadosContext';
import { LISTA_MOEDAS, MOEDAS } from '../format';
import { CodigoMoeda, Planejamento } from '../types';
import { Cartao, CORES, Segmentado, SOMBRA } from './ui';

/** Bandeira de cada moeda. */
export const BANDEIRAS: Record<CodigoMoeda, string> = {
  EUR: '🇪🇺',
  BRL: '🇧🇷',
  USD: '🇺🇸',
  CHF: '🇨🇭',
  GBP: '🇬🇧',
};

export function SeletorPlanejamento() {
  const { dados, planejamentos, selecionarPlanejamento } = useDados();
  // undefined = janela fechada · null = criando · Planejamento = editando
  const [janela, setJanela] = useState<Planejamento | null | undefined>(undefined);

  /** Abre a janela de edição do planejamento (renomear, moeda, excluir). */
  function abrirOpcoes(p: Planejamento) {
    selecionarPlanejamento(p.id);
    setJanela(p);
  }

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={estilos.faixa}
        style={estilos.rolagem}
      >
        {planejamentos.map((p) => {
          const ativo = p.id === dados.id;
          return (
            <Pressable
              key={p.id}
              // Se já está aberto, o toque abre as opções (renomear etc.)
              onPress={() => (ativo ? abrirOpcoes(p) : selecionarPlanejamento(p.id))}
              onLongPress={() => abrirOpcoes(p)}
              style={[estilos.chip, ativo && estilos.chipAtivo]}
            >
              <Text style={estilos.bandeira}>{BANDEIRAS[p.moeda]}</Text>
              <Text style={[estilos.chipTexto, ativo && estilos.chipTextoAtivo]} numberOfLines={1}>
                {p.nome}
              </Text>
              {ativo && <Text style={estilos.lapis}>✎</Text>}
            </Pressable>
          );
        })}
        <Pressable onPress={() => setJanela(null)} style={[estilos.chip, estilos.chipNovo]}>
          <Text style={estilos.chipNovoTexto}>+ Planejamento</Text>
        </Pressable>
      </ScrollView>

      <ModalPlanejamento
        visivel={janela !== undefined}
        planejamento={janela ?? null}
        aoFechar={() => setJanela(undefined)}
      />
    </>
  );
}

// ============================================================
// Janela para criar ou editar um planejamento
// ============================================================

function ModalPlanejamento(props: {
  visivel: boolean;
  /** null = criar um novo */
  planejamento: Planejamento | null;
  aoFechar: () => void;
}) {
  const {
    planejamentos,
    criarPlanejamento,
    renomearPlanejamento,
    definirMoeda,
    excluirPlanejamento,
  } = useDados();
  const editando = props.planejamento !== null;
  const [nome, setNome] = useState('');
  const [moeda, setMoeda] = useState<CodigoMoeda>('BRL');

  function aoAbrir() {
    setNome(props.planejamento?.nome ?? '');
    setMoeda(props.planejamento?.moeda ?? 'BRL');
  }

  function salvar() {
    if (nome.trim() === '') {
      Alert.alert('Falta o nome', 'Dê um nome ao planejamento (ex.: Planejamento 2).');
      return;
    }
    const p = props.planejamento;
    if (p) {
      // Editando o planejamento aberto
      renomearPlanejamento(p.id, nome.trim());
      if (moeda !== p.moeda) definirMoeda(moeda);
    } else {
      criarPlanejamento(nome.trim(), moeda);
    }
    props.aoFechar();
  }

  function excluir() {
    const p = props.planejamento;
    if (!p) return;
    if (planejamentos.length <= 1) {
      Alert.alert('Não é possível excluir', 'Você precisa ter pelo menos um planejamento.');
      return;
    }
    Alert.alert(
      'Excluir planejamento',
      `Excluir "${p.nome}" e todos os lançamentos dele? Isso não pode ser desfeito.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            excluirPlanejamento(p.id);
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
            {editando ? 'Editar planejamento' : 'Novo planejamento'}
          </Text>
          <View style={estilos.modalLado} />
        </View>

        <ScrollView contentContainerStyle={estilos.modalConteudo} keyboardShouldPersistTaps="handled">
          {!editando && (
            <Text style={estilos.explicacao}>
              Cada planejamento tem sua própria moeda, caixa e lançamentos. Ex.: um para você em
              euro e outro para despesas no Brasil em real.
            </Text>
          )}

          <Cartao>
            <Text style={estilos.rotulo}>Nome</Text>
            <TextInput
              value={nome}
              onChangeText={setNome}
              placeholder="Ex.: Planejamento 2 "
              placeholderTextColor="#B9C2BB"
              style={estilos.input}
              autoFocus={!editando}
            />
          </Cartao>

          <Cartao>
            <Text style={[estilos.rotulo, { marginBottom: 10 }]}>Moeda</Text>
            <Segmentado<CodigoMoeda>
              opcoes={LISTA_MOEDAS.map((m) => ({
                valor: m.codigo,
                rotulo: `${BANDEIRAS[m.codigo]} ${m.simbolo}`,
              }))}
              valor={moeda}
              aoMudar={setMoeda}
            />
            <Text style={estilos.moedaNome}>{MOEDAS[moeda].nome}</Text>
            {editando && (
              <Text style={estilos.aviso}>
                Mudar a moeda não converte os valores, só troca o símbolo.
              </Text>
            )}
          </Cartao>

          <Pressable
            onPress={salvar}
            style={({ pressed }) => [estilos.botaoCriar, pressed && { opacity: 0.85 }]}
          >
            <Text style={estilos.botaoCriarTexto}>
              {editando ? 'Salvar alterações' : 'Criar planejamento'}
            </Text>
          </Pressable>

          {editando && (
            <Pressable onPress={excluir} style={estilos.botaoExcluir} hitSlop={8}>
              <Text style={estilos.botaoExcluirTexto}>Excluir planejamento</Text>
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
  rolagem: {
    flexGrow: 0,
    flexShrink: 0, // não deixa a faixa ser "espremida" e cortar os botões
    marginHorizontal: -20, // deixa a faixa encostar nas bordas da tela
    marginBottom: 16,
  },
  faixa: {
    paddingHorizontal: 20,
    gap: 8,
    paddingVertical: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: CORES.cartao,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: 200,
    borderWidth: 1,
    borderColor: CORES.separador,
  },
  chipAtivo: {
    backgroundColor: CORES.primaria,
    borderColor: CORES.primaria,
    ...SOMBRA,
  },
  bandeira: {
    fontSize: 16,
  },
  chipTexto: {
    fontSize: 14,
    fontWeight: '600',
    color: CORES.texto,
  },
  chipTextoAtivo: {
    color: '#FFFFFF',
    flexShrink: 1,
  },
  lapis: {
    fontSize: 15,
    color: '#FFFFFF',
    opacity: 0.85,
  },
  chipNovo: {
    backgroundColor: CORES.mentaClara,
    borderColor: CORES.mentaClara,
  },
  chipNovoTexto: {
    fontSize: 14,
    fontWeight: '700',
    color: CORES.primaria,
  },

  // Janela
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
  },
  explicacao: {
    fontSize: 14,
    color: CORES.textoSecundario,
    lineHeight: 20,
  },
  rotulo: {
    fontSize: 13,
    color: CORES.textoSecundario,
  },
  input: {
    fontSize: 18,
    color: CORES.texto,
    paddingVertical: 6,
  },
  moedaNome: {
    fontSize: 13,
    color: CORES.primaria,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
  },
  botaoCriar: {
    marginTop: 6,
    backgroundColor: CORES.primaria,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    ...SOMBRA,
  },
  botaoCriarTexto: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  aviso: {
    fontSize: 12,
    color: CORES.textoSecundario,
    textAlign: 'center',
    marginTop: 6,
  },
  botaoExcluir: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  botaoExcluirTexto: {
    fontSize: 15,
    fontWeight: '600',
    color: CORES.negativo,
  },
});