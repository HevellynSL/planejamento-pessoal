// ============================================================
// CartaoBackup.tsx — Cartão "Backup dos seus dados"
// Fica no final da Visão Geral, com dois botões:
// - Exportar backup: salva uma cópia de TODOS os planejamentos
// - Restaurar backup: volta os dados de um arquivo salvo antes
// ============================================================

import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { escolherBackup, exportarBackup } from '../backup';
import { useDados } from '../DadosContext';
import { Cartao, CORES } from './ui';

/** "2026-11-25T10:00:00Z" → "25/11/2026" */
function dataBonita(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'data desconhecida';
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${d.getFullYear()}`;
}

export function CartaoBackup() {
  const { estadoCompleto, restaurarEstado } = useDados();

  async function exportar() {
    try {
      await exportarBackup(estadoCompleto);
    } catch {
      Alert.alert('Não foi possível exportar', 'Tente de novo em alguns instantes.');
    }
  }

  async function restaurar() {
    try {
      const resultado = await escolherBackup();
      if (resultado.tipo === 'cancelado') return;
      if (resultado.tipo === 'invalido') {
        Alert.alert(
          'Arquivo inválido',
          'Escolha um arquivo de backup criado por este app (planejamento-backup-....json).'
        );
        return;
      }

      const qtd = resultado.estado.planejamentos.length;
      Alert.alert(
        'Restaurar backup?',
        `Backup de ${dataBonita(resultado.criadoEm)} com ${qtd} ${
          qtd === 1 ? 'planejamento' : 'planejamentos'
        }.\n\nTodos os dados atuais serão SUBSTITUÍDOS pelos do backup.`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Restaurar',
            style: 'destructive',
            onPress: () => {
              restaurarEstado(resultado.estado);
              Alert.alert('Pronto!', 'Seus dados foram restaurados.');
            },
          },
        ]
      );
    } catch {
      Alert.alert('Não foi possível abrir o arquivo', 'Tente de novo em alguns instantes.');
    }
  }

  return (
    <Cartao style={estilos.cartao}>
      <Text style={estilos.titulo}>🔒 Backup dos seus dados</Text>
      <Text style={estilos.texto}>
        Seus dados ficam só neste celular. Exporte um backup de vez em quando e guarde no
        "Arquivos", no iCloud Drive ou mande para o seu e-mail.
      </Text>

      <View style={estilos.botoes}>
        <Pressable
          onPress={exportar}
          style={({ pressed }) => [estilos.botaoPrimario, pressed && { opacity: 0.85 }]}
        >
          <Text style={estilos.botaoPrimarioTexto}>Exportar backup</Text>
        </Pressable>
        <Pressable
          onPress={restaurar}
          style={({ pressed }) => [estilos.botaoSecundario, pressed && { opacity: 0.85 }]}
        >
          <Text style={estilos.botaoSecundarioTexto}>Restaurar</Text>
        </Pressable>
      </View>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    marginTop: 26,
  },
  titulo: {
    fontSize: 16,
    fontWeight: '800',
    color: CORES.texto,
  },
  texto: {
    fontSize: 13,
    color: CORES.textoSecundario,
    lineHeight: 19,
    marginTop: 6,
  },
  botoes: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  botaoPrimario: {
    flex: 1,
    backgroundColor: CORES.primaria,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  botaoPrimarioTexto: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  botaoSecundario: {
    flex: 1,
    backgroundColor: CORES.mentaClara,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  botaoSecundarioTexto: {
    color: CORES.primaria,
    fontSize: 15,
    fontWeight: '700',
  },
});