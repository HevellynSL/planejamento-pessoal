// ============================================================
// AlertaWeb.tsx — Avisos e confirmações na versão web (PWA)
//
// No iPhone e no Android, Alert.alert abre a janelinha nativa.
// No navegador, o React Native simplesmente IGNORA o Alert.alert
// (não aparece nada e os botões nunca são chamados).
//
// Este arquivo resolve isso SEM mudar as outras telas:
// 1) Na web, ele substitui o Alert.alert por uma versão nossa,
//    que guarda o aviso numa "caixinha" (store).
// 2) O componente <AlertaWeb /> (colocado uma vez no _layout)
//    mostra esse aviso numa janela com o visual do app.
//
// No iPhone e no Android nada muda: o componente não desenha
// nada e o Alert.alert continua sendo o nativo.
// ============================================================

import { useSyncExternalStore } from 'react';
import { Alert, AlertButton, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { CORES, SOMBRA } from './ui';

/** Um aviso esperando para aparecer na tela. */
interface AvisoWeb {
  titulo: string;
  mensagem?: string;
  botoes: AlertButton[];
}

// ------------------------------------------------------------
// "Caixinha" que guarda o aviso atual (mesma ideia do navegacaoGastos.ts)
// ------------------------------------------------------------

let avisoAtual: AvisoWeb | null = null;
const ouvintes = new Set<() => void>();

function mudarAviso(novo: AvisoWeb | null): void {
  avisoAtual = novo;
  ouvintes.forEach((avisar) => avisar());
}

function ouvir(avisar: () => void): () => void {
  ouvintes.add(avisar);
  return () => {
    ouvintes.delete(avisar);
  };
}

function lerAviso(): AvisoWeb | null {
  return avisoAtual;
}

// ------------------------------------------------------------
// Na web: troca o Alert.alert (que não faz nada) pelo nosso
// Isso roda uma vez, quando o arquivo é carregado.
// ------------------------------------------------------------

if (Platform.OS === 'web') {
  Alert.alert = (titulo: string, mensagem?: string, botoes?: AlertButton[]) => {
    mudarAviso({
      titulo,
      mensagem,
      // Sem botões = um "OK" simples, igual ao iPhone
      botoes: botoes && botoes.length > 0 ? botoes : [{ text: 'OK' }],
    });
  };
}

// ------------------------------------------------------------
// Janela do aviso (só desenha algo na web)
// ------------------------------------------------------------

export function AlertaWeb() {
  const aviso = useSyncExternalStore(ouvir, lerAviso, lerAviso);

  // Nada a mostrar (ou não é web): não desenha nada.
  // Importante: a janela só é criada quando o aviso chega. Assim ela
  // entra na página DEPOIS das outras janelas (ex.: "Novo lançamento")
  // e aparece por cima delas, e não escondida atrás.
  if (Platform.OS !== 'web' || aviso === null) return null;
  const aberto: AvisoWeb = aviso; // daqui para baixo, sempre existe

  /** Fecha o aviso e depois executa o que o botão manda. */
  function tocar(botao: AlertButton) {
    mudarAviso(null);
    botao.onPress?.();
  }

  /** Tocar fora da janela = mesmo que tocar em "Cancelar" (se existir). */
  function tocarFora() {
    const cancelar = aberto.botoes.find((b) => b.style === 'cancel');
    if (cancelar) {
      tocar(cancelar);
    } else if (aberto.botoes.length === 1) {
      tocar(aberto.botoes[0]); // aviso simples com "OK"
    }
    // Se há escolhas e nenhum "Cancelar", obriga a escolher
  }

  // Até 2 botões ficam lado a lado; 3 ou mais ficam um embaixo do outro
  const emLinha = aberto.botoes.length <= 2;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={tocarFora}>
      <Pressable style={estilos.fundo} onPress={tocarFora}>
        {/* Tocar dentro da janela não fecha */}
        <Pressable style={estilos.janela} onPress={() => {}}>
          <Text style={estilos.titulo}>{aberto.titulo}</Text>
          {aberto.mensagem ? <Text style={estilos.mensagem}>{aberto.mensagem}</Text> : null}

          <View style={[estilos.botoes, emLinha ? estilos.botoesLinha : estilos.botoesColuna]}>
            {aberto.botoes.map((botao, indice) => {
              const cancelar = botao.style === 'cancel';
              const destrutivo = botao.style === 'destructive';
              return (
                <Pressable
                  key={`${botao.text ?? 'botao'}-${indice}`}
                  onPress={() => tocar(botao)}
                  style={({ pressed }) => [
                    estilos.botao,
                    emLinha && { flex: 1 },
                    cancelar
                      ? estilos.botaoCancelar
                      : destrutivo
                        ? estilos.botaoDestrutivo
                        : estilos.botaoNormal,
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text
                    style={[
                      estilos.botaoTexto,
                      cancelar
                        ? { color: CORES.texto }
                        : destrutivo
                          ? { color: CORES.negativo }
                          : { color: CORES.primaria },
                    ]}
                  >
                    {botao.text ?? 'OK'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ------------------------------------------------------------
// Estilos
// ------------------------------------------------------------

const estilos = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(31,42,36,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  janela: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: CORES.cartao,
    borderRadius: 22,
    padding: 20,
    ...SOMBRA,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    color: CORES.texto,
    textAlign: 'center',
  },
  mensagem: {
    fontSize: 14,
    color: CORES.textoSecundario,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  botoes: {
    marginTop: 18,
    gap: 8,
  },
  botoesLinha: {
    flexDirection: 'row',
  },
  botoesColuna: {
    flexDirection: 'column',
  },
  botao: {
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  botaoNormal: {
    backgroundColor: CORES.mentaClara,
  },
  botaoDestrutivo: {
    backgroundColor: CORES.negativoClaro,
  },
  botaoCancelar: {
    backgroundColor: CORES.controle,
  },
  botaoTexto: {
    fontSize: 15,
    fontWeight: '600',
  },
});