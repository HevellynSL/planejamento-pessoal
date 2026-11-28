// ============================================================
// TelaAbertura.tsx — Tela de abertura (splash) do app
//
// Aparece quando o app abre: o logo surge com uma animação
// suave, espera os dados carregarem (no mínimo 1,2 segundo)
// e depois some devagar, mostrando as abas.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { CORES, DEGRADE_MENTA, SOMBRA } from './ui';

/** Tempo mínimo que a abertura fica na tela (em milissegundos). */
const TEMPO_MINIMO = 1200;

export function TelaAbertura(props: {
  /** true quando os dados do celular já foram carregados. */
  pronto: boolean;
  /** Chamado quando a animação de saída termina. */
  aoTerminar: () => void;
}) {
  const opacidade = useRef(new Animated.Value(0)).current;
  const escala = useRef(new Animated.Value(0.85)).current;
  const [tempoMinimoPassou, setTempoMinimoPassou] = useState(false);

  // 1) Entrada: o logo aparece crescendo levemente
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacidade, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(escala, { toValue: 1, friction: 6, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => setTempoMinimoPassou(true), TEMPO_MINIMO);
    return () => clearTimeout(timer);
  }, [opacidade, escala]);

  // 2) Saída: quando os dados estão prontos e o tempo mínimo passou
  const { pronto, aoTerminar } = props;
  const jaSaiu = useRef(false); // garante que a saída acontece uma vez só
  useEffect(() => {
    if (pronto && tempoMinimoPassou && !jaSaiu.current) {
      jaSaiu.current = true;
      Animated.timing(opacidade, { toValue: 0, duration: 350, useNativeDriver: true }).start(
        () => aoTerminar()
      );
    }
  }, [pronto, tempoMinimoPassou, opacidade, aoTerminar]);

  return (
    <View style={estilos.tela}>
      <Animated.View
        style={[estilos.centro, { opacity: opacidade, transform: [{ scale: escala }] }]}
      >
        {/* Logo: quadrado menta com 3 barrinhas subindo (gráfico de crescimento) */}
        <View style={estilos.logo}>
          <View style={[estilos.barra, { height: 22 }]} />
          <View style={[estilos.barra, { height: 34 }]} />
          <View style={[estilos.barra, { height: 48 }]} />
        </View>

        <Text style={estilos.nome}>
          Planejamento <Text style={estilos.nomeDestaque}>Pessoal</Text>
        </Text>
        <Text style={estilos.frase}>Seu dinheiro, mês a mês</Text>
      </Animated.View>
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  centro: {
    alignItems: 'center',
  },
  logo: {
    width: 104,
    height: 104,
    borderRadius: 30,
    backgroundColor: CORES.menta,
    experimental_backgroundImage: DEGRADE_MENTA,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 26,
    marginBottom: 24,
    ...SOMBRA,
  },
  barra: {
    width: 14,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
  },
  nome: {
    fontSize: 28,
    fontWeight: '800',
    color: CORES.texto,
    letterSpacing: -0.5,
  },
  nomeDestaque: {
    color: CORES.primaria,
  },
  frase: {
    fontSize: 15,
    color: CORES.textoSecundario,
    marginTop: 6,
  },
});