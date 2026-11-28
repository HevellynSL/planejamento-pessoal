// ============================================================
// ui.tsx — Tema visual e peças reutilizáveis
// Estilo: verde menta + creme (clean e suave)
// ============================================================

import { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';

import { aplicarMascaraValor, MOEDAS } from '../format';
import { rotuloMes, somarMeses } from '../projection';
import { CodigoMoeda, MesAno } from '../types';

/** Paleta de cores do app. */
export const CORES = {
  fundo: '#F7F4EE', // creme
  cartao: '#FFFFFF',
  texto: '#1F2A24', // verde quase preto
  textoSecundario: '#7C877F',
  separador: '#EEE9DF',
  controle: '#EFEAE0',

  primaria: '#2F8F6B', // verde menta escuro (botões, destaques)
  menta: '#8ED8B8',
  mentaClara: '#E3F4EC',

  positivo: '#2F8F6B', // entradas / saldo positivo
  negativo: '#E0675A', // saídas / saldo negativo (coral suave)
  negativoClaro: '#FBE7E3',
};

/** Degradê menta usado no cartão principal. */
export const DEGRADE_MENTA = 'linear-gradient(135deg, #CDEFDF 0%, #9EDDC1 55%, #7CCBA9 100%)';

/** Sombra suave padrão dos cartões (iPhone usa "shadow", Android usa "elevation"). */
export const SOMBRA: ViewStyle = {
  shadowColor: '#5B6B60',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

// ------------------------------------------------------------
// Cartao: caixa branca arredondada com sombra suave
// ------------------------------------------------------------

export function Cartao(props: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[estilos.cartao, props.style]}>{props.children}</View>;
}

/** Título pequeno de seção (ex.: "ESTE MÊS"). */
export function TituloSecao(props: { children: ReactNode }) {
  return <Text style={estilos.tituloSecao}>{props.children}</Text>;
}

// ------------------------------------------------------------
// Segmentado: botões lado a lado em formato de pílula
// ------------------------------------------------------------

interface OpcaoSegmentado<T extends string> {
  valor: T;
  rotulo: string;
}

export function Segmentado<T extends string>(props: {
  opcoes: OpcaoSegmentado<T>[];
  valor: T;
  aoMudar: (valor: T) => void;
}) {
  return (
    <View style={estilos.segmentado}>
      {props.opcoes.map((opcao) => {
        const ativo = opcao.valor === props.valor;
        return (
          <Pressable
            key={opcao.valor}
            onPress={() => props.aoMudar(opcao.valor)}
            style={[estilos.segmento, ativo && estilos.segmentoAtivo]}
          >
            <Text style={[estilos.segmentoTexto, ativo && estilos.segmentoTextoAtivo]}>
              {opcao.rotulo}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ------------------------------------------------------------
// SeletorMes: ‹ nov/2026 ›
// ------------------------------------------------------------

export function SeletorMes(props: { valor: MesAno; aoMudar: (valor: MesAno) => void }) {
  return (
    <View style={estilos.linhaControle}>
      <BotaoRedondo texto="‹" aoTocar={() => props.aoMudar(somarMeses(props.valor, -1))} />
      <Text style={estilos.valorControle}>{rotuloMes(props.valor)}</Text>
      <BotaoRedondo texto="›" aoTocar={() => props.aoMudar(somarMeses(props.valor, 1))} />
    </View>
  );
}

// ------------------------------------------------------------
// Contador: − 6x +  (para número de parcelas)
// ------------------------------------------------------------

export function Contador(props: {
  valor: number;
  aoMudar: (valor: number) => void;
  minimo?: number;
  maximo?: number;
}) {
  const minimo = props.minimo ?? 1;
  const maximo = props.maximo ?? 120;
  return (
    <View style={estilos.linhaControle}>
      <BotaoRedondo texto="−" aoTocar={() => props.aoMudar(Math.max(minimo, props.valor - 1))} />
      <Text style={estilos.valorControle}>{props.valor}x</Text>
      <BotaoRedondo texto="+" aoTocar={() => props.aoMudar(Math.min(maximo, props.valor + 1))} />
    </View>
  );
}

function BotaoRedondo(props: { texto: string; aoTocar: () => void }) {
  return (
    <Pressable
      onPress={props.aoTocar}
      hitSlop={8}
      style={({ pressed }) => [estilos.botaoRedondo, pressed && { opacity: 0.6 }]}
    >
      <Text style={estilos.botaoRedondoTexto}>{props.texto}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------
// CampoValor: campo de dinheiro com máscara (digita 12345 → 123,45)
// "grande" = versão em destaque, centralizada (usada nos cadastros)
// ------------------------------------------------------------

export function CampoValor(props: {
  texto: string;
  aoMudar: (texto: string) => void;
  moeda: CodigoMoeda;
  grande?: boolean;
}) {
  const info = MOEDAS[props.moeda];
  const g = props.grande;
  return (
    <View style={[estilos.campoValor, g && estilos.campoValorGrande]}>
      {info.posicao === 'antes' && (
        <Text style={[estilos.simbolo, g && estilos.simboloGrande]}>{info.simbolo}</Text>
      )}
      <TextInput
        value={props.texto}
        onChangeText={(t) => props.aoMudar(aplicarMascaraValor(t))}
        keyboardType="number-pad"
        placeholder="0,00"
        placeholderTextColor="#B9C2BB"
        style={[estilos.campoValorInput, g && estilos.campoValorInputGrande]}
      />
      {info.posicao === 'depois' && (
        <Text style={[estilos.simbolo, g && estilos.simboloGrande]}>{info.simbolo}</Text>
      )}
    </View>
  );
}

// ------------------------------------------------------------
// CaixaMarcar: caixinha redonda de "pago" / "recebido"
// ------------------------------------------------------------

export function CaixaMarcar(props: { marcado: boolean; aoTocar: () => void }) {
  return (
    <Pressable
      onPress={props.aoTocar}
      hitSlop={10}
      style={[estilos.caixa, props.marcado && estilos.caixaMarcada]}
    >
      {props.marcado && <Text style={estilos.caixaVisto}>✓</Text>}
    </Pressable>
  );
}

// ------------------------------------------------------------
// Avatar: bolinha colorida com a inicial do lançamento
// ------------------------------------------------------------

export function Avatar(props: { texto: string; tipo: 'entrada' | 'saida' }) {
  const entrada = props.tipo === 'entrada';
  return (
    <View
      style={[
        estilos.avatar,
        { backgroundColor: entrada ? CORES.mentaClara : CORES.negativoClaro },
      ]}
    >
      <Text style={[estilos.avatarTexto, { color: entrada ? CORES.positivo : CORES.negativo }]}>
        {props.texto.trim().charAt(0).toUpperCase() || '•'}
      </Text>
    </View>
  );
}

// ------------------------------------------------------------
// MenuEscolha: lista de opções que sobe de baixo da tela
// (funciona igual no iPhone e no Android, com quantas opções quiser)
// ------------------------------------------------------------

export interface OpcaoMenu {
  texto: string;
  aoEscolher: () => void;
  /** true = texto em vermelho (ex.: Excluir). */
  destrutivo?: boolean;
}

export interface DadosMenu {
  titulo: string;
  mensagem?: string;
  opcoes: OpcaoMenu[];
}

/** Mostra o menu quando "menu" não é null. */
export function MenuEscolha(props: { menu: DadosMenu | null; aoFechar: () => void }) {
  const menu = props.menu;
  return (
    <Modal
      visible={menu !== null}
      transparent
      animationType="none"
      onRequestClose={props.aoFechar}
    >
      <Pressable style={estilos.menuFundo} onPress={props.aoFechar}>
        {/* Tocar dentro da caixa não fecha o menu */}
        <Pressable style={estilos.menuCaixa} onPress={() => {}}>
          {menu !== null && (
            <>
              <Text style={estilos.menuTitulo}>{menu.titulo}</Text>
              {menu.mensagem ? <Text style={estilos.menuMensagem}>{menu.mensagem}</Text> : null}
              {menu.opcoes.map((opcao) => (
                <Pressable
                  key={opcao.texto}
                  onPress={() => {
                    props.aoFechar();
                    // Espera o menu fechar antes de agir (ex.: abrir outro aviso)
                    setTimeout(opcao.aoEscolher, 300);
                  }}
                  style={({ pressed }) => [estilos.menuOpcao, pressed && { opacity: 0.6 }]}
                >
                  <Text
                    style={[estilos.menuOpcaoTexto, opcao.destrutivo && { color: CORES.negativo }]}
                  >
                    {opcao.texto}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                onPress={props.aoFechar}
                style={({ pressed }) => [estilos.menuCancelar, pressed && { opacity: 0.6 }]}
              >
                <Text style={estilos.menuCancelarTexto}>Cancelar</Text>
              </Pressable>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ------------------------------------------------------------
// Estilos
// ------------------------------------------------------------

const estilos = StyleSheet.create({
  cartao: {
    backgroundColor: CORES.cartao,
    borderRadius: 20,
    padding: 18,
    ...SOMBRA,
  },
  tituloSecao: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.6,
    color: CORES.textoSecundario,
    textTransform: 'uppercase',
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 4,
  },
  segmentado: {
    flexDirection: 'row',
    backgroundColor: CORES.controle,
    borderRadius: 14,
    padding: 4,
  },
  segmento: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentoAtivo: {
    backgroundColor: CORES.cartao,
    ...SOMBRA,
  },
  segmentoTexto: {
    fontSize: 14,
    fontWeight: '500',
    color: CORES.textoSecundario,
  },
  segmentoTextoAtivo: {
    fontWeight: '700',
    color: CORES.primaria,
  },
  linhaControle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  botaoRedondo: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: CORES.mentaClara,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoRedondoTexto: {
    fontSize: 20,
    fontWeight: '700',
    color: CORES.primaria,
    marginTop: -2,
  },
  valorControle: {
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
    minWidth: 80,
    textAlign: 'center',
  },
  campoValor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  campoValorGrande: {
    justifyContent: 'center',
    paddingVertical: 8,
  },
  simbolo: {
    fontSize: 17,
    color: CORES.textoSecundario,
  },
  simboloGrande: {
    fontSize: 28,
    fontWeight: '600',
  },
  campoValorInput: {
    flex: 1,
    fontSize: 17,
    color: CORES.texto,
    paddingVertical: 4,
  },
  campoValorInputGrande: {
    flex: 0,
    minWidth: 120,
    fontSize: 42,
    fontWeight: '700',
    textAlign: 'center',
  },
  caixa: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#C9D2CC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caixaMarcada: {
    backgroundColor: CORES.primaria,
    borderColor: CORES.primaria,
  },
  caixaVisto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    marginTop: -1,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: {
    fontSize: 17,
    fontWeight: '700',
  },

  // Menu de opções
  menuFundo: {
    flex: 1,
    backgroundColor: 'rgba(31,42,36,0.35)',
    justifyContent: 'flex-end',
    padding: 12,
  },
  menuCaixa: {
    backgroundColor: CORES.cartao,
    borderRadius: 22,
    padding: 18,
    paddingBottom: 12,
    marginBottom: 20,
  },
  menuTitulo: {
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
    textAlign: 'center',
  },
  menuMensagem: {
    fontSize: 14,
    color: CORES.textoSecundario,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  menuOpcao: {
    marginTop: 10,
    backgroundColor: CORES.mentaClara,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  menuOpcaoTexto: {
    fontSize: 16,
    fontWeight: '600',
    color: CORES.primaria,
    textAlign: 'center',
  },
  menuCancelar: {
    marginTop: 6,
    paddingVertical: 14,
    alignItems: 'center',
  },
  menuCancelarTexto: {
    fontSize: 16,
    fontWeight: '600',
    color: CORES.textoSecundario,
  },
});