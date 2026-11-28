// ============================================================
// _layout.tsx — Estrutura principal do app
// - DadosProvider: faz as 4 abas compartilharem os dados
// - TelaAbertura: aparece ao abrir o app, enquanto os dados carregam
// - Abas:
//   · iPhone e Android → NativeTabs (barra de abas nativa)
//     ícones: "sf" = iPhone (SF Symbols) · "md" = Android (Material)
//   · Web (PWA) → Tabs "em JavaScript", com a barra EMBAIXO
//     (as NativeTabs na web viram uma pílula escura no topo,
//     que cobre o título e corta a 4ª aba)
// - AlertaWeb: faz os avisos (Alert.alert) funcionarem na web
// ============================================================

import { NativeTabs } from 'expo-router/native-tabs';
import { Tabs } from 'expo-router/js-tabs';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ColorValue, Platform, useWindowDimensions, ViewStyle } from 'react-native';

import { AlertaWeb } from '../components/AlertaWeb';
import { TelaAbertura } from '../components/TelaAbertura';
import { CORES } from '../components/ui';
import { DadosProvider, useDados } from '../DadosContext';

export default function LayoutPrincipal() {
  return (
    <DadosProvider>
      <Conteudo />
      {/* Só desenha algo na web; no celular não faz nada */}
      <AlertaWeb />
    </DadosProvider>
  );
}

/** Mostra a abertura primeiro e, quando ela termina, as abas. */
function Conteudo() {
  const { carregando } = useDados();
  const [mostrarAbertura, setMostrarAbertura] = useState(true);

  if (mostrarAbertura) {
    return <TelaAbertura pronto={!carregando} aoTerminar={() => setMostrarAbertura(false)} />;
  }

  return Platform.OS === 'web' ? <AbasWeb /> : <AbasNativas />;
}

// ------------------------------------------------------------
// iPhone e Android: barra de abas nativa (igual antes)
// ------------------------------------------------------------

function AbasNativas() {
  return (
    <NativeTabs tintColor={CORES.primaria}>
      {/* Aba 1: Visão Geral (arquivo index.tsx) */}
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Visão Geral</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="show_chart" />
      </NativeTabs.Trigger>

      {/* Aba 2: Gastos do mês (arquivo gastos.tsx) */}
      <NativeTabs.Trigger name="gastos">
        <NativeTabs.Trigger.Label>Gastos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="cart" md="shopping_cart" />
      </NativeTabs.Trigger>

      {/* Aba 3: Lançamentos (arquivo lancamentos.tsx) */}
      <NativeTabs.Trigger name="lancamentos">
        <NativeTabs.Trigger.Label>Lançamentos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="list.bullet.rectangle" md="receipt_long" />
      </NativeTabs.Trigger>

      {/* Aba 4: Linha do Tempo (arquivo linha-do-tempo.tsx) */}
      <NativeTabs.Trigger name="linha-do-tempo">
        <NativeTabs.Trigger.Label>Linha do Tempo</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

// ------------------------------------------------------------
// Web (PWA): barra de abas embaixo, com o visual do app
// Os ícones usam os mesmos nomes Material do Android.
// ------------------------------------------------------------

/** Ícone de uma aba na web (mesmos ícones do Android). */
function IconeAba(props: { nome: 'show_chart' | 'shopping_cart' | 'receipt_long' | 'calendar_month'; cor: ColorValue }) {
  return (
    <SymbolView
      name={{ ios: 'circle', android: props.nome, web: props.nome }}
      tintColor={props.cor}
      size={24}
    />
  );
}

/**
 * Espaço da barrinha do iPhone e dos cantos arredondados da tela.
 * "env(safe-area-inset-bottom)" é o tamanho dessa área em cada aparelho
 * (0 em celulares sem barrinha). No mínimo 8 de folga.
 * O navegador entende esse texto; o TypeScript não conhece, por isso o "as".
 */
const ESPACO_BARRINHA = {
  paddingBottom: 'max(8px, env(safe-area-inset-bottom))',
  height: 'auto',
} as unknown as ViewStyle;

function AbasWeb() {
  // Telas estreitas (ex.: iPhone SE, 320–375 de largura): texto um pouco menor
  const { width } = useWindowDimensions();
  const tamanhoTexto = width < 360 ? 9 : width < 400 ? 10 : 11;

  return (
    <Tabs
      screenOptions={{
        headerShown: false, // cada tela já desenha o próprio título
        tabBarActiveTintColor: CORES.primaria,
        tabBarInactiveTintColor: CORES.textoSecundario,
        tabBarStyle: [
          {
            backgroundColor: CORES.cartao,
            borderTopColor: CORES.separador,
            paddingTop: 6,
            paddingHorizontal: 12, // afasta o 1º e o último dos cantos arredondados
          },
          ESPACO_BARRINHA,
        ],
        tabBarLabelStyle: { fontSize: tamanhoTexto, lineHeight: 14, fontWeight: '600' },
        tabBarItemStyle: { paddingVertical: 2, paddingHorizontal: 0 },
        sceneStyle: { backgroundColor: CORES.fundo },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Visão Geral',
          tabBarIcon: ({ color }) => <IconeAba nome="show_chart" cor={color} />,
        }}
      />
      <Tabs.Screen
        name="gastos"
        options={{
          title: 'Gastos',
          tabBarIcon: ({ color }) => <IconeAba nome="shopping_cart" cor={color} />,
        }}
      />
      <Tabs.Screen
        name="lancamentos"
        options={{
          title: 'Lançamentos',
          tabBarIcon: ({ color }) => <IconeAba nome="receipt_long" cor={color} />,
        }}
      />
      <Tabs.Screen
        name="linha-do-tempo"
        options={{
          // Em telas bem estreitas o nome inteiro não cabe
          title: width < 360 ? 'Linha' : 'Linha do Tempo',
          tabBarIcon: ({ color }) => <IconeAba nome="calendar_month" cor={color} />,
        }}
      />
    </Tabs>
  );
}