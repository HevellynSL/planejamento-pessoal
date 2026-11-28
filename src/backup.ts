// ============================================================
// backup.ts — Exportar e restaurar uma cópia dos dados
//
// Exportar: cria um arquivo .json com TODOS os planejamentos e
// abre a janela de compartilhar do iPhone (salvar no "Arquivos",
// iCloud Drive, enviar por e-mail, WhatsApp...).
// Restaurar: você escolhe o arquivo .json e o app volta a ter
// exatamente os dados daquele backup.
// ============================================================

import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { validarEstado } from './storage';
import { EstadoApp } from './types';

/** Marca que identifica um arquivo de backup deste app. */
const IDENTIFICADOR = 'planejamento-pessoal';

/** Formato do arquivo de backup. */
interface ArquivoBackup {
  app: string;
  versao: number;
  criadoEm: string;
  estado: EstadoApp;
}

/** Data de hoje no formato 2026-11-25 (para o nome do arquivo). */
function dataDeHoje(): string {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

/** Cria o arquivo de backup e abre a janela de compartilhar. */
export async function exportarBackup(estado: EstadoApp): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Compartilhar não está disponível neste aparelho.');
  }

  const conteudo: ArquivoBackup = {
    app: IDENTIFICADOR,
    versao: 1,
    criadoEm: new Date().toISOString(),
    estado,
  };

  const arquivo = new File(Paths.cache, `planejamento-backup-${dataDeHoje()}.json`);
  if (arquivo.exists) arquivo.delete();
  arquivo.create();
  arquivo.write(JSON.stringify(conteudo, null, 2));

  await Sharing.shareAsync(arquivo.uri, { dialogTitle: 'Salvar backup' });
}

/** Resultado de escolher um arquivo de backup. */
export type ResultadoBackup =
  | { tipo: 'cancelado' }
  | { tipo: 'invalido' }
  | { tipo: 'ok'; estado: EstadoApp; criadoEm: string };

/** Abre o seletor de arquivos e lê um backup. */
export async function escolherBackup(): Promise<ResultadoBackup> {
  const escolha = await File.pickFileAsync();
  if (escolha.canceled) return { tipo: 'cancelado' };

  try {
    const texto = await escolha.result.text();
    const lido = JSON.parse(texto) as Partial<ArquivoBackup>;
    if (lido.app !== IDENTIFICADOR) return { tipo: 'invalido' };

    const estado = validarEstado(lido.estado);
    if (estado === null) return { tipo: 'invalido' };

    return { tipo: 'ok', estado, criadoEm: lido.criadoEm ?? '' };
  } catch {
    return { tipo: 'invalido' };
  }
}