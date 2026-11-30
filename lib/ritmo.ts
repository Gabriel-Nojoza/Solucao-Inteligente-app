// Indicadores da tela de Ritmo do BI (Meta do vendedor e Meta por vendedor do supervisor), com os
// filtros do logo. Quem calcula é o robô "ritmo-bi", que pergunta ao Power BI na hora.
import { supabase } from "./supabase";

export type Periodo = "ontem" | "hoje" | "anterior" | "personalizado";
export type Situacao = "todos" | "abaixo" | "batendo";
export type Escolha = { cod: number; nome: string };

export type FiltrosRitmo = {
  tipos: number[]; // tipo de venda (CONDVENDA): 1 venda normal, 5 bonificação...
  periodo: Periodo;
  de: string | null; // período personalizado (AAAA-MM-DD)
  ate: string | null;
  filial: string | null; // null = todas
  fornecedor: Escolha | null;
  vendedor: Escolha | null; // supervisor: um vendedor só
  situacao: Situacao; // supervisor: quem mostrar na tabela
};

export const FILTROS_PADRAO: FiltrosRitmo = {
  tipos: [1, 5],
  periodo: "ontem",
  de: null,
  ate: null,
  filial: null,
  fornecedor: null,
  vendedor: null,
  situacao: "todos",
};

export type LinhaRitmo = {
  codusur: number;
  nome: string;
  meta: number;
  ped: number; // pedidos enviados (R$)
  fat: number; // faturado (R$)
  aberto: number; // pedidos ainda não faturados (R$)
  fatAberto: number;
  saldo: number; // quanto falta para a meta
  diaria: number | null; // quanto vender por dia útil que falta
  pct: number | null; // % da meta (null = sem meta)
  desconto: number | null; // % (negativo)
  cadastros: number;
  pmr: number | null; // prazo médio de recebimento (dias)
  clientes: number; // clientes que compraram no período
  carteira: number;
  pedidos: number;
  mix: number; // produtos diferentes vendidos
  vendaMedia: number;
  tendencia: number;
};

export type Ritmo = {
  filtros: unknown;
  periodo: {
    ini: string;
    fim: string;
    mesIni: string;
    mesFim: string;
    hoje: string;
    diasUteis: number;
    diasPassados: number;
    diasRestantes: number;
    ritmo: number; // 0 a 1
    metaDiaria: number;
  };
  atualizado: string | null;
  total: Omit<LinhaRitmo, "codusur" | "nome">;
  vendedores: LinhaRitmo[];
  dias: { data: string; meta: number; realizado: number }[];
  ultimoDia: { data: string; meta: number; realizado: number } | null;
};

export type Opcoes = { filiais: string[]; tipos: number[]; fornecedores: Escolha[] };

// ---------------------------------------------------------------- chamadas ao robô
async function chamar<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("ritmo-bi", { body: corpo });
  if (error) {
    // O robô manda { erro: "..." } com uma frase pronta para mostrar
    let msg = "Não foi possível falar com o Power BI agora. Tente de novo.";
    const resp = (error as { context?: Response }).context;
    if (resp && typeof resp.json === "function") {
      try {
        const j = await resp.json();
        if (j?.erro) msg = j.erro;
      } catch {
        // fica a frase padrão
      }
    }
    throw new Error(msg);
  }
  return data as T;
}

export function buscarRitmo(f: FiltrosRitmo, codusur?: number): Promise<Ritmo> {
  return chamar<Ritmo>({
    acao: "ritmo",
    codusur,
    filtros: {
      tipos: f.tipos,
      periodo: f.periodo,
      de: f.de,
      ate: f.ate,
      filial: f.filial,
      fornecedor: f.fornecedor?.cod ?? null,
      vendedores: f.vendedor ? [f.vendedor.cod] : [],
    },
  });
}

export function buscarOpcoes(codusur?: number): Promise<Opcoes> {
  return chamar<Opcoes>({ acao: "opcoes", codusur });
}

// ---------------------------------------------------------------- filtros guardados na sessão
// (trocar de aba e voltar mantém os filtros; fechar o navegador volta ao padrão)
export function lerFiltros(tela: string): FiltrosRitmo {
  try {
    const t = sessionStorage.getItem(`filtros:${tela}`);
    if (t) return { ...FILTROS_PADRAO, ...JSON.parse(t) };
  } catch {
    // sem sessionStorage: usa o padrão
  }
  return { ...FILTROS_PADRAO };
}
export function guardarFiltros(tela: string, f: FiltrosRitmo) {
  try {
    sessionStorage.setItem(`filtros:${tela}`, JSON.stringify(f));
  } catch {
    // não guarda; tudo bem
  }
}

// ---------------------------------------------------------------- textos
export const NOME_TIPO: Record<number, string> = { 1: "Venda normal", 5: "Bonificação" };
export const nomeTipo = (t: number) => NOME_TIPO[t] ?? "Outro tipo";
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function nomePeriodo(f: Pick<FiltrosRitmo, "periodo" | "de" | "ate">): string {
  if (f.periodo === "hoje") return "Mês atual até hoje";
  if (f.periodo === "anterior") return "Mês anterior";
  if (f.periodo === "personalizado") return f.de && f.ate ? `${ddmm(f.de)} a ${ddmm(f.ate)}` : "Personalizado";
  return "Mês atual até ontem";
}

// O que aparece na faixa "Filtros:" abaixo do título
export function chipsDosFiltros(f: FiltrosRitmo, { supervisor = false, base = true } = {}): string[] {
  return [
    `Tipo de venda: ${f.tipos.join(", ") || "nenhum"}`,
    nomePeriodo(f),
    f.filial ? `Filial ${f.filial.padStart(2, "0")}` : "Todas",
    supervisor && f.situacao === "abaixo" ? "Abaixo do ritmo" : null,
    supervisor && f.situacao === "batendo" ? "Batendo" : null,
    supervisor && f.vendedor ? `Vendedor: ${f.vendedor.nome}` : null,
    f.fornecedor ? `Fornecedor: ${f.fornecedor.nome}` : null,
    base ? "Pedidos enviados" : null,
  ].filter(Boolean) as string[];
}

// "R$ 38.760" sem centavos; "38.760" sem o R$
export const inteiro = (v: number) => Math.round(v).toLocaleString("pt-BR");
export const porcento = (v: number, casas = 1) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
export const comSinal = (v: number) => (v < 0 ? `−${porcento(Math.abs(v))}` : porcento(v));
export const ddmmDe = ddmm;
