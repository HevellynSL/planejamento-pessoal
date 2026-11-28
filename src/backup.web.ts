// ============================================================
// backup.web.ts — Backup na versão WEB (PWA no iPhone)
//
// O Expo escolhe o arquivo sozinho pela "extensão de plataforma":
// - No iPhone/Android (Expo Go ou loja) → usa o backup.ts
// - No navegador / PWA                  → usa ESTE backup.web.ts
// Por isso as telas não mudam: o CartaoBackup continua chamando
// exportarBackup() e escolherBackup() do mesmo jeito.
//
// Exportar: abre a janela de compartilhar do iPhone (Salvar em
// Arquivos, e-mail, WhatsApp...). Se o navegador não tiver essa
// janela (ex.: no computador), o arquivo é baixado direto.
// Restaurar: abre o seletor de arquivos para escolher o .json.
//
// O arquivo de backup é IGUAL ao do app instalado: dá para fazer
// backup no PWA e restaurar no app da loja (e vice-versa).
// ============================================================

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

/** Baixa o arquivo pelo jeito clássico (link de download invisível). */
function baixarArquivo(arquivo: File): void {
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = arquivo.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Dá um tempinho para o download começar antes de liberar a memória
  setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}

/** Cria o arquivo de backup e abre a janela de compartilhar (ou baixa). */
export async function exportarBackup(estado: EstadoApp): Promise<void> {
  const conteudo: ArquivoBackup = {
    app: IDENTIFICADOR,
    versao: 1,
    criadoEm: new Date().toISOString(),
    estado,
  };

  const arquivo = new File(
    [JSON.stringify(conteudo, null, 2)],
    `planejamento-backup-${dataDeHoje()}.json`,
    { type: 'application/json' }
  );

  // 1) iPhone/Android: janela de compartilhar com o arquivo
  const podeCompartilhar =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [arquivo] });

  if (podeCompartilhar) {
    try {
      await navigator.share({ files: [arquivo], title: 'Backup do Planejamento' });
      return;
    } catch (erro) {
      // Fechou a janela sem escolher nada: não é erro, só não faz nada
      if (erro instanceof Error && erro.name === 'AbortError') return;
      // Qualquer outro problema: tenta o download normal abaixo
    }
  }

  // 2) Computador (ou sem janela de compartilhar): baixa o arquivo
  baixarArquivo(arquivo);
}

/** Resultado de escolher um arquivo de backup. */
export type ResultadoBackup =
  | { tipo: 'cancelado' }
  | { tipo: 'invalido' }
  | { tipo: 'ok'; estado: EstadoApp; criadoEm: string };

/** Abre o seletor de arquivos do navegador e devolve o arquivo escolhido. */
function escolherArquivo(): Promise<File | null> {
  return new Promise((resolver) => {
    const campo = document.createElement('input');
    campo.type = 'file';
    campo.accept = '.json,application/json';
    campo.onchange = () => resolver(campo.files?.[0] ?? null);
    // Navegadores mais novos avisam quando a pessoa cancela
    campo.addEventListener('cancel', () => resolver(null));
    campo.click();
  });
}

/** Abre o seletor de arquivos e lê um backup. */
export async function escolherBackup(): Promise<ResultadoBackup> {
  const arquivo = await escolherArquivo();
  if (arquivo === null) return { tipo: 'cancelado' };

  try {
    const texto = await arquivo.text();
    const lido = JSON.parse(texto) as Partial<ArquivoBackup>;
    if (lido.app !== IDENTIFICADOR) return { tipo: 'invalido' };

    const estado = validarEstado(lido.estado);
    if (estado === null) return { tipo: 'invalido' };

    return { tipo: 'ok', estado, criadoEm: lido.criadoEm ?? '' };
  } catch {
    return { tipo: 'invalido' };
  }
}
