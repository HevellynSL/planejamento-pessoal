// ============================================================
// DadosContext.tsx — "Memória compartilhada" do app
//
// Guarda todos os planejamentos (ex.: "Meu" em €, "Sogros" em R$)
// e entrega para as 3 abas o planejamento que está aberto.
// - Carrega do celular quando o app abre
// - Salva no celular automaticamente a cada mudança
// - Recalcula a projeção de 12 meses sempre que algo muda
// ============================================================

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  arredondar,
  atualizarHistorico,
  calcularProjecao,
  diferencaEmMeses,
  mesAnoAtual,
  receitaEntraNoMes,
  somarMeses,
  totalGastoNoMes,
  valorDoLancamentoNoMes,
} from './projection';
import {
  carregarEstado,
  dadosNovos,
  estadoNovo,
  gerarId,
  novoPlanejamento,
  salvarEstado,
} from './storage';
import {
  CategoriaGasto,
  CodigoMoeda,
  DividaExtra,
  DividaRecorrente,
  EstadoApp,
  GastoVariavel,
  MesAno,
  Planejamento,
  ProjecaoMes,
  Receita,
} from './types';

/** Campos que a tela informa ao cadastrar (id e data são gerados aqui). */
type NovaReceita = Omit<Receita, 'id' | 'criadoEm'>;
type NovaRecorrente = Omit<DividaRecorrente, 'id' | 'criadoEm'>;
type NovaExtra = Omit<DividaExtra, 'id' | 'criadoEm'>;
type NovaCategoria = Omit<CategoriaGasto, 'id' | 'criadoEm'>;
type NovoGasto = Omit<GastoVariavel, 'id' | 'criadoEm'>;

/** Tudo o que as telas conseguem ler e fazer. */
interface ValorDoContexto {
  /** Planejamento aberto agora (as telas mostram este). */
  dados: Planejamento;
  /** Todos os planejamentos (para o seletor no topo). */
  planejamentos: Planejamento[];
  /** true enquanto os dados ainda estão sendo lidos do celular. */
  carregando: boolean;
  /** Projeção dos próximos 12 meses do planejamento aberto. */
  projecao: ProjecaoMes[];
  /** Tudo o que está salvo (todos os planejamentos) — usado no backup. */
  estadoCompleto: EstadoApp;
  /** Substitui TODOS os dados pelos de um backup. */
  restaurarEstado: (novo: EstadoApp) => void;

  // Planejamentos
  selecionarPlanejamento: (id: string) => void;
  criarPlanejamento: (nome: string, moeda: CodigoMoeda) => void;
  renomearPlanejamento: (id: string, nome: string) => void;
  excluirPlanejamento: (id: string) => void;

  // Planejamento aberto
  /**
   * Informa o caixa de hoje.
   * @param jaNoCaixa ids das receitas/contas DESTE mês que já entraram ou
   *                  saíram da conta (não são contadas de novo).
   */
  definirSaldoInicial: (valor: number, jaNoCaixa: string[]) => void;
  definirMoeda: (moeda: CodigoMoeda) => void;

  adicionarReceita: (nova: NovaReceita) => void;
  editarReceita: (id: string, novosDados: NovaReceita) => void;
  removerReceita: (id: string) => void;

  adicionarRecorrente: (nova: NovaRecorrente) => void;
  editarRecorrente: (id: string, novosDados: NovaRecorrente) => void;
  removerRecorrente: (id: string) => void;

  /**
   * Muda o valor de uma conta fixa ou receita fixa SÓ a partir de um mês.
   * Os meses anteriores continuam com o valor antigo.
   * (Por dentro: encerra o item antigo no mês anterior e cria um novo.)
   */
  mudarValorAPartirDe: (
    tipo: 'recorrente' | 'receita',
    id: string,
    novoValor: number,
    aPartirDe: MesAno
  ) => void;

  adicionarExtra: (nova: NovaExtra) => void;
  editarExtra: (id: string, novosDados: NovaExtra) => void;
  removerExtra: (id: string) => void;

  /**
   * Encerra um lançamento sem apagar o histórico.
   * @param ultimoMes último mês em que ele ainda conta
   */
  encerrarLancamento: (
    tipo: 'recorrente' | 'receita' | 'extra',
    id: string,
    ultimoMes: MesAno
  ) => void;

  // Gastos do mês
  adicionarCategoria: (nova: NovaCategoria) => void;
  editarCategoria: (id: string, novosDados: NovaCategoria) => void;
  /** Exclui a categoria e todos os gastos dela (só para quem lançou por engano). */
  removerCategoria: (id: string) => void;
  /** Arquiva a categoria a partir deste mês, guardando os gastos antigos. */
  arquivarCategoria: (id: string) => void;
  /** Volta a usar uma categoria arquivada. */
  reativarCategoria: (id: string) => void;
  adicionarGasto: (novo: NovoGasto) => void;
  removerGasto: (id: string) => void;

  /** O lançamento está marcado como pago (ou recebido) naquele mês? */
  estaPago: (id: string, mesAno: string) => boolean;
  /** Marca ou desmarca como pago (ou recebido) naquele mês. */
  alternarPago: (id: string, mesAno: string) => void;

  /** Apaga os lançamentos e o caixa do planejamento aberto. */
  apagarTudo: () => void;
}

const DadosContext = createContext<ValorDoContexto | null>(null);

/** Envolve o app inteiro (usado no _layout.tsx). */
export function DadosProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoApp>(estadoNovo);
  const [carregando, setCarregando] = useState(true);

  // 1) Ao abrir o app: carrega o que estava salvo no celular
  useEffect(() => {
    carregarEstado().then((salvo) => {
      setEstado(salvo);
      setCarregando(false);
    });
  }, []);

  // 2) Histórico: guarda a "foto" dos meses que já terminaram.
  //    Roda ao abrir o app e sempre que algo muda (ex.: virou o mês,
  //    ou você lançou um gasto atrasado num mês que passou).
  useEffect(() => {
    if (carregando) return;
    setEstado((atual) => {
      let mudou = false;
      const planejamentos = atual.planejamentos.map((p) => {
        const historico = atualizarHistorico(p);
        if (historico === p.historico) return p;
        mudou = true;
        return { ...p, historico };
      });
      return mudou ? { ...atual, planejamentos } : atual;
    });
  }, [estado, carregando]);

  // 3) A cada mudança: salva no celular
  //    (só depois de carregar, para não apagar os dados com o estado vazio)
  useEffect(() => {
    if (!carregando) {
      salvarEstado(estado);
    }
  }, [estado, carregando]);

  // Planejamento aberto
  const dados =
    estado.planejamentos.find((p) => p.id === estado.ativoId) ?? estado.planejamentos[0];

  // 4) Recalcula a projeção sempre que o planejamento aberto muda
  const projecao = useMemo(() => calcularProjecao(dados), [dados]);

  /** Altera só o planejamento aberto. */
  function atualizarAtivo(mudar: (p: Planejamento) => Planejamento) {
    setEstado((atual) => ({
      ...atual,
      planejamentos: atual.planejamentos.map((p) => (p.id === atual.ativoId ? mudar(p) : p)),
    }));
  }

  const agora = () => new Date().toISOString();

  /** Ao excluir um lançamento, apaga também as marcações de pago dele. */
  const semMarcacoes = (pagos: string[], id: string) =>
    pagos.filter((chave) => !chave.startsWith(`${id}@`));

  /** Ao excluir um lançamento, tira ele também da lista "já no caixa". */
  const semJaNoCaixa = (ids: string[], id: string) => ids.filter((i) => i !== id);

  const valor: ValorDoContexto = {
    dados,
    planejamentos: estado.planejamentos,
    carregando,
    projecao,
    estadoCompleto: estado,
    restaurarEstado: (novo) => setEstado(novo),

    // ---------- Planejamentos ----------
    selecionarPlanejamento: (id) => setEstado((atual) => ({ ...atual, ativoId: id })),

    criarPlanejamento: (nome, moeda) => {
      const novo = novoPlanejamento(nome, moeda);
      setEstado((atual) => ({
        ...atual,
        planejamentos: [...atual.planejamentos, novo],
        ativoId: novo.id,
      }));
    },

    renomearPlanejamento: (id, nome) =>
      setEstado((atual) => ({
        ...atual,
        planejamentos: atual.planejamentos.map((p) => (p.id === id ? { ...p, nome } : p)),
      })),

    excluirPlanejamento: (id) =>
      setEstado((atual) => {
        if (atual.planejamentos.length <= 1) return atual; // sempre fica pelo menos 1
        const restantes = atual.planejamentos.filter((p) => p.id !== id);
        return {
          ...atual,
          planejamentos: restantes,
          ativoId: atual.ativoId === id ? restantes[0].id : atual.ativoId,
        };
      }),

    // ---------- Planejamento aberto ----------
    // Ao informar o caixa, ele passa a valer a partir do mês atual
    definirSaldoInicial: (saldoInicial, jaNoCaixa) =>
      atualizarAtivo((p) => {
        const mes = mesAnoAtual();
        // Gastos do mês já lançados = já saíram do banco
        const gastosJaNoCaixa: Record<string, number> = {};
        for (const cat of p.categorias) {
          const gasto = totalGastoNoMes(p, cat.id, mes);
          if (gasto > 0) gastosJaNoCaixa[cat.id] = gasto;
        }
        // Marcações deste mês passam a ser exatamente o que você marcou:
        // - marcado (já está no valor) → fica como pago/recebido
        // - desmarcado → volta a ser "ainda vai entrar/sair"
        // Assim o caixa não desconta de novo o que já está no valor digitado.
        const deOutrosMeses = p.pagos.filter((chave) => !chave.endsWith(`@${mes}`));
        const novasMarcas = jaNoCaixa.map((id) => `${id}@${mes}`);
        return {
          ...p,
          // Antes de mudar o ponto de partida, guarda a foto dos meses passados
          historico: atualizarHistorico(p),
          saldoInicial,
          mesReferencia: mes,
          jaNoCaixa,
          gastosJaNoCaixa,
          pagos: [...deOutrosMeses, ...novasMarcas],
        };
      }),

    definirMoeda: (moeda) => atualizarAtivo((p) => ({ ...p, moeda })),

    // Receita nova que já entra neste mês conta como RECEBIDA:
    // aparece em "Recebido" na Visão Geral e soma no caixa.
    // (Se ainda não caiu na conta, é só desmarcar a bolinha em Lançamentos.)
    adicionarReceita: (nova) =>
      atualizarAtivo((p) => {
        const receita: Receita = { ...nova, id: gerarId(), criadoEm: agora() };
        const mes = mesAnoAtual();
        const recebida = receitaEntraNoMes(receita, mes);
        return {
          ...p,
          receitas: [...p.receitas, receita],
          pagos: recebida ? [...p.pagos, `${receita.id}@${mes}`] : p.pagos,
        };
      }),

    editarReceita: (id, novosDados) =>
      atualizarAtivo((p) => ({
        ...p,
        receitas: p.receitas.map((r) => (r.id === id ? { ...r, ...novosDados } : r)),
      })),

    removerReceita: (id) =>
      atualizarAtivo((p) => ({
        ...p,
        receitas: p.receitas.filter((r) => r.id !== id),
        pagos: semMarcacoes(p.pagos, id),
        jaNoCaixa: semJaNoCaixa(p.jaNoCaixa, id),
      })),

    adicionarRecorrente: (nova) =>
      atualizarAtivo((p) => ({
        ...p,
        recorrentes: [...p.recorrentes, { ...nova, id: gerarId(), criadoEm: agora() }],
      })),

    editarRecorrente: (id, novosDados) =>
      atualizarAtivo((p) => ({
        ...p,
        recorrentes: p.recorrentes.map((d) => (d.id === id ? { ...d, ...novosDados } : d)),
      })),

    removerRecorrente: (id) =>
      atualizarAtivo((p) => ({
        ...p,
        recorrentes: p.recorrentes.filter((d) => d.id !== id),
        pagos: semMarcacoes(p.pagos, id),
        jaNoCaixa: semJaNoCaixa(p.jaNoCaixa, id),
      })),

    mudarValorAPartirDe: (tipo, id, novoValor, aPartirDe) =>
      atualizarAtivo((p) => {
        const lista = tipo === 'recorrente' ? p.recorrentes : p.receitas;
        const antigo = lista.find((item) => item.id === id);
        if (!antigo) return p;

        // Se o item começa nesse mês (ou depois), é só corrigir o valor
        const comecaDepois =
          antigo.mesInicio !== undefined && diferencaEmMeses(antigo.mesInicio, aPartirDe) <= 0;
        if (comecaDepois) {
          const corrigida = lista.map((item) =>
            item.id === id ? { ...item, valor: novoValor } : item
          );
          return tipo === 'recorrente'
            ? { ...p, recorrentes: corrigida as DividaRecorrente[] }
            : { ...p, receitas: corrigida as Receita[] };
        }

        // Senão: o antigo termina no mês anterior e um novo começa em "aPartirDe"
        const novoId = gerarId();
        const encerrado = { ...antigo, mesFim: somarMeses(aPartirDe, -1) };
        const novo = {
          ...antigo,
          id: novoId,
          valor: novoValor,
          mesInicio: aPartirDe,
          mesFim: antigo.mesFim,
          criadoEm: agora(),
        };
        const atualizada = [...lista.map((item) => (item.id === id ? encerrado : item)), novo];

        // Marcações de "pago" a partir desse mês passam para o item novo
        const pagos = p.pagos.map((chave) => {
          const [idMarcado, mes] = chave.split('@');
          return idMarcado === id && diferencaEmMeses(aPartirDe, mes) >= 0
            ? `${novoId}@${mes}`
            : chave;
        });

        // Se o item novo já vale no mês do caixa, a marca "já no caixa" passa para ele
        const novoValeNoCaixa = diferencaEmMeses(aPartirDe, p.mesReferencia) >= 0;
        const jaNoCaixa = novoValeNoCaixa
          ? p.jaNoCaixa.map((i) => (i === id ? novoId : i))
          : p.jaNoCaixa;

        return tipo === 'recorrente'
          ? { ...p, recorrentes: atualizada as DividaRecorrente[], pagos, jaNoCaixa }
          : { ...p, receitas: atualizada as Receita[], pagos, jaNoCaixa };
      }),

    adicionarExtra: (nova) =>
      atualizarAtivo((p) => ({
        ...p,
        extras: [...p.extras, { ...nova, id: gerarId(), criadoEm: agora() }],
      })),

    editarExtra: (id, novosDados) =>
      atualizarAtivo((p) => ({
        ...p,
        extras: p.extras.map((e) => (e.id === id ? { ...e, ...novosDados } : e)),
      })),

    removerExtra: (id) =>
      atualizarAtivo((p) => ({
        ...p,
        extras: p.extras.filter((e) => e.id !== id),
        pagos: semMarcacoes(p.pagos, id),
        jaNoCaixa: semJaNoCaixa(p.jaNoCaixa, id),
      })),

    encerrarLancamento: (tipo, id, ultimoMes) =>
      atualizarAtivo((p) => {
        if (tipo === 'recorrente') {
          return {
            ...p,
            recorrentes: p.recorrentes.map((d) => (d.id === id ? { ...d, mesFim: ultimoMes } : d)),
          };
        }
        if (tipo === 'receita') {
          return {
            ...p,
            receitas: p.receitas.map((r) => (r.id === id ? { ...r, mesFim: ultimoMes } : r)),
          };
        }
        // Compra parcelada: fica só com as parcelas até o último mês
        return {
          ...p,
          extras: p.extras.map((e) => {
            if (e.id !== id) return e;
            const parcelas = Math.max(1, diferencaEmMeses(e.mesInicio, ultimoMes) + 1);
            if (parcelas >= e.totalParcelas) return e;
            return {
              ...e,
              totalParcelas: parcelas,
              valorTotal: arredondar(e.valorParcela * parcelas),
            };
          }),
        };
      }),

    // ---------- Gastos do mês ----------
    adicionarCategoria: (nova) =>
      atualizarAtivo((p) => ({
        ...p,
        categorias: [...p.categorias, { ...nova, id: gerarId(), criadoEm: agora() }],
      })),

    editarCategoria: (id, novosDados) =>
      atualizarAtivo((p) => ({
        ...p,
        categorias: p.categorias.map((c) => (c.id === id ? { ...c, ...novosDados } : c)),
      })),

    removerCategoria: (id) =>
      atualizarAtivo((p) => {
        const gastosJaNoCaixa = { ...p.gastosJaNoCaixa };
        delete gastosJaNoCaixa[id];
        return {
          ...p,
          categorias: p.categorias.filter((c) => c.id !== id),
          gastos: p.gastos.filter((g) => g.categoriaId !== id),
          gastosJaNoCaixa,
        };
      }),

    arquivarCategoria: (id) =>
      atualizarAtivo((p) => ({
        ...p,
        categorias: p.categorias.map((c) =>
          c.id === id ? { ...c, arquivadaEm: mesAnoAtual() } : c
        ),
      })),

    reativarCategoria: (id) =>
      atualizarAtivo((p) => ({
        ...p,
        categorias: p.categorias.map((c) => (c.id === id ? { ...c, arquivadaEm: undefined } : c)),
      })),

    adicionarGasto: (novo) =>
      atualizarAtivo((p) => ({
        ...p,
        gastos: [...p.gastos, { ...novo, id: gerarId(), criadoEm: agora() }],
      })),

    removerGasto: (id) =>
      atualizarAtivo((p) => ({ ...p, gastos: p.gastos.filter((g) => g.id !== id) })),

    // ---------- Pago / não pago ----------
    estaPago: (id, mesAno) => dados.pagos.includes(`${id}@${mesAno}`),

    alternarPago: (id, mesAno) =>
      atualizarAtivo((p) => {
        const chave = `${id}@${mesAno}`;
        const desmarcando = p.pagos.includes(chave);
        const pagos = desmarcando ? p.pagos.filter((c) => c !== chave) : [...p.pagos, chave];

        // Caso especial: desmarcar algo que você marcou como "já está no valor"
        // ao atualizar o caixa. Esse item foi incluído direto no caixa digitado,
        // então, para desfazer, o caixa volta como se ele não tivesse acontecido:
        // conta paga → o valor volta para o caixa; receita → sai do caixa.
        // (O "caixa no fim do mês" continua igual: o item volta a "ainda vai...")
        const estavaNoCaixa =
          desmarcando && mesAno === p.mesReferencia && p.jaNoCaixa.includes(id);
        if (!estavaNoCaixa) return { ...p, pagos };

        const item = valorDoLancamentoNoMes(p, id, mesAno);
        const ajuste = item === null ? 0 : item.entrada ? -item.valor : item.valor;
        return {
          ...p,
          pagos,
          jaNoCaixa: p.jaNoCaixa.filter((i) => i !== id),
          saldoInicial: arredondar(p.saldoInicial + ajuste),
        };
      }),

    apagarTudo: () =>
      atualizarAtivo((p) => ({ ...dadosNovos(), id: p.id, nome: p.nome, moeda: p.moeda })),
  };

  return <DadosContext.Provider value={valor}>{children}</DadosContext.Provider>;
}

/**
 * Atalho para as telas usarem os dados.
 * Ex.: const { dados, projecao, adicionarReceita } = useDados();
 */
export function useDados(): ValorDoContexto {
  const contexto = useContext(DadosContext);
  if (contexto === null) {
    throw new Error('useDados precisa estar dentro de <DadosProvider>.');
  }
  return contexto;
}