import { SupabaseClient } from "@supabase/supabase-js";
import { Cupom, CupomFormValues } from "./types";
import { normalizarNomeLoja, ordenarLojas } from "./mock-data";

function linhaParaCupom(linha: any): Cupom {
  return {
    id: linha.id,
    loja: normalizarNomeLoja(linha.loja),
    nomeCupom: linha.nome_cupom,
    descontoPercentual: linha.desconto_percentual ?? undefined,
    valorCupom: linha.valor_cupom ?? undefined,
    descricao: linha.descricao ?? undefined,
    observacoes: linha.observacoes ?? undefined,
    linkProdutos: linha.link_produtos ?? undefined,
    linkResgate: linha.link_resgate ?? undefined,
    corLoja: linha.cor_loja,
    validade: linha.validade ?? undefined,
    ativo: linha.ativo,
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
    publicadoEm: linha.publicado_em ?? linha.criado_em,
    relampago: linha.relampago ?? false,
  };
}

function cupomParaLinha(valores: Partial<CupomFormValues>) {
  return {
    loja: valores.loja ? normalizarNomeLoja(valores.loja) : valores.loja,
    nome_cupom: valores.nomeCupom,
    desconto_percentual: valores.descontoPercentual ?? null,
    valor_cupom: valores.valorCupom || null,
    descricao: valores.descricao || null,
    observacoes: valores.observacoes || null,
    link_produtos: valores.linkProdutos || null,
    link_resgate: valores.linkResgate || null,
    cor_loja: valores.corLoja,
    validade: valores.validade || null,
    ativo: valores.ativo ?? true,
    relampago: valores.relampago ?? false,
  };
}

export function cupomExpirado(cupom: Cupom): boolean {
  if (!cupom.validade) return false;
  return new Date(cupom.validade).getTime() < Date.now();
}

/** Filtros do painel de cupons. Datas no formato AAAA-MM-DD (horário de Brasília). */
export type FiltrosCuponsAdmin = {
  situacao?: "ativos" | "vencidos" | "arquivados" | "relampago";
  loja?: string;
  cadastradoDe?: string;
  cadastradoAte?: string;
};

const inicioDiaBrasilia = (data: string) => new Date(`${data}T00:00:00-03:00`).toISOString();
const fimDiaBrasilia = (data: string) => new Date(`${data}T23:59:59.999-03:00`).toISOString();

/** Mesma regra dos filtros, para aplicar na lista completa usada pela pesquisa. */
export function cupomPassaNosFiltros(cupom: Cupom, filtros: FiltrosCuponsAdmin) {
  const vencido = cupomExpirado(cupom);
  if (filtros.situacao === "ativos" && !(cupom.ativo && !vencido)) return false;
  if (filtros.situacao === "vencidos" && !(cupom.ativo && vencido)) return false;
  if (filtros.situacao === "arquivados" && cupom.ativo) return false;
  if (filtros.situacao === "relampago" && !cupom.relampago) return false;
  if (filtros.loja && cupom.loja !== normalizarNomeLoja(filtros.loja)) return false;
  const criado = Date.parse(cupom.criadoEm);
  if (filtros.cadastradoDe && criado < Date.parse(inicioDiaBrasilia(filtros.cadastradoDe))) return false;
  if (filtros.cadastradoAte && criado > Date.parse(fimDiaBrasilia(filtros.cadastradoAte))) return false;
  return true;
}

export async function listarCuponsPaginados(
  supabase: SupabaseClient,
  pagina = 1,
  itensPorPagina = 30,
  filtros: FiltrosCuponsAdmin = {}
): Promise<{ itens: Cupom[]; total: number }> {
  const paginaSegura = Math.max(1, pagina);
  const limiteSeguro = Math.max(1, itensPorPagina);
  const inicio = (paginaSegura - 1) * limiteSeguro;
  const fim = inicio + limiteSeguro - 1;
  const agora = new Date().toISOString();

  let consulta = supabase.from("coupons").select("*", { count: "exact" });
  if (filtros.situacao === "ativos") consulta = consulta.eq("ativo", true).or(`validade.is.null,validade.gte.${agora}`);
  if (filtros.situacao === "vencidos") consulta = consulta.eq("ativo", true).lt("validade", agora);
  if (filtros.situacao === "arquivados") consulta = consulta.eq("ativo", false);
  if (filtros.situacao === "relampago") consulta = consulta.eq("relampago", true);
  if (filtros.loja) consulta = consulta.eq("loja", filtros.loja);
  if (filtros.cadastradoDe) consulta = consulta.gte("criado_em", inicioDiaBrasilia(filtros.cadastradoDe));
  if (filtros.cadastradoAte) consulta = consulta.lte("criado_em", fimDiaBrasilia(filtros.cadastradoAte));

  const { data, error, count } = await consulta
    .order("criado_em", { ascending: false })
    .range(inicio, fim);

  if (error) throw error;
  return {
    itens: (data ?? []).map(linhaParaCupom),
    total: count ?? 0,
  };
}

export async function listarCuponsParaBuscaAdmin(
  supabase: SupabaseClient
): Promise<Cupom[]> {
  const TAMANHO_LOTE = 1000;
  const acumulado: any[] = [];
  let inicio = 0;

  while (true) {
    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .order("criado_em", { ascending: false })
      .range(inicio, inicio + TAMANHO_LOTE - 1);

    if (error) throw error;
    const lote = data ?? [];
    acumulado.push(...lote);

    if (lote.length < TAMANHO_LOTE) break;
    inicio += TAMANHO_LOTE;
  }

  return acumulado.map(linhaParaCupom);
}

/**
 * A pesquisa pública percorre todos os lotes de cupons ativos.
 * Executada SOMENTE quando o visitante efetivamente faz uma busca,
 * evitando a limitação padrão de 1.000 registros do PostgREST.
 * A RLS do Supabase continua sendo aplicada normalmente.
 */
const CAMPOS_BUSCA_PUBLICA = [
  "id", "loja", "nome_cupom", "desconto_percentual", "valor_cupom",
  "descricao", "observacoes", "link_produtos", "link_resgate", "cor_loja",
  "validade", "ativo", "criado_em", "atualizado_em", "publicado_em", "relampago",
].join(",");

let cuponsBuscaPublicaCache: { valor: Cupom[]; expiraEm: number } | null = null;
let cuponsBuscaPublicaEmAndamento: Promise<Cupom[]> | null = null;

function invalidarCacheBuscaCuponsPublica() {
  cuponsBuscaPublicaCache = null;
}

export async function listarCuponsParaBuscaPublica(supabase: SupabaseClient): Promise<Cupom[]> {
  if (cuponsBuscaPublicaCache && cuponsBuscaPublicaCache.expiraEm > Date.now()) {
    return cuponsBuscaPublicaCache.valor;
  }
  if (cuponsBuscaPublicaEmAndamento) return cuponsBuscaPublicaEmAndamento;

  cuponsBuscaPublicaEmAndamento = (async () => {
    const TAMANHO_LOTE = 500;
    const acumulado: Cupom[] = [];
    let inicio = 0;

    while (true) {
      const { data, error } = await supabase
        .from("coupons")
        .select(CAMPOS_BUSCA_PUBLICA)
        .eq("ativo", true)
        .order("criado_em", { ascending: false })
        .order("id", { ascending: false })
        .range(inicio, inicio + TAMANHO_LOTE - 1);
      if (error) throw error;

      const lote = data ?? [];
      acumulado.push(...lote.map(linhaParaCupom));
      if (lote.length < TAMANHO_LOTE) break;
      inicio += TAMANHO_LOTE;
    }

    cuponsBuscaPublicaCache = { valor: acumulado, expiraEm: Date.now() + 10_000 };
    return acumulado;
  })();

  try {
    return await cuponsBuscaPublicaEmAndamento;
  } finally {
    cuponsBuscaPublicaEmAndamento = null;
  }
}

export async function listarCupons(supabase: SupabaseClient): Promise<Cupom[]> {
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .order("criado_em", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(linhaParaCupom);
}

export async function buscarCupomPorId(
  supabase: SupabaseClient,
  id: string
): Promise<Cupom | null> {
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? linhaParaCupom(data) : null;
}

/** Busca pelo começo do id, usado no link curto. Se dois cupons coincidirem, não abre nenhum:
 * é melhor do que mandar o cliente para o cupom errado. */
export async function buscarCupomPorFaixaDeId(
  supabase: SupabaseClient,
  de: string,
  ate: string
): Promise<Cupom | null> {
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .gte("id", de)
    .lte("id", ate)
    .limit(2);
  if (error) throw error;
  return data?.length === 1 ? linhaParaCupom(data[0]) : null;
}

export async function salvarNovoCupom(
  supabase: SupabaseClient,
  valores: CupomFormValues
): Promise<Cupom> {
  const { data, error } = await supabase
    .from("coupons")
    .insert(cupomParaLinha(valores))
    .select()
    .single();
  if (error) throw error;
  invalidarCacheBuscaCuponsPublica();
  return linhaParaCupom(data);
}

export async function atualizarCupom(
  supabase: SupabaseClient,
  id: string,
  valores: CupomFormValues
): Promise<Cupom> {
  const { data, error } = await supabase
    .from("coupons")
    .update({ ...cupomParaLinha(valores), atualizado_em: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  invalidarCacheBuscaCuponsPublica();
  return linhaParaCupom(data);
}

/** Cria uma cópia do cupom para editar (por exemplo, o mesmo cupom com nova validade).
 * A cópia nasce desativada, para não aparecer em dobro no site antes da revisão. */
export async function duplicarCupom(supabase: SupabaseClient, id: string): Promise<Cupom> {
  const original = await buscarCupomPorId(supabase, id);
  if (!original) throw new Error("Cupom não encontrado");
  const { id: _id, criadoEm: _c, atualizadoEm: _a, publicadoEm: _p, ...valores } = original;
  return salvarNovoCupom(supabase, { ...valores, ativo: false });
}

/** Lojas de todos os cupons (ativos ou não), para o filtro do painel. */
export async function listarLojasCuponsAdmin(supabase: SupabaseClient): Promise<string[]> {
  const lojas = new Set<string>();
  const lote = 1000;
  let inicio = 0;
  while (true) {
    const { data, error } = await supabase
      .from("coupons")
      .select("loja")
      .order("loja", { ascending: true })
      .range(inicio, inicio + lote - 1);
    if (error) throw error;
    for (const item of data ?? []) {
      const loja = typeof item.loja === "string" ? item.loja.trim() : "";
      if (loja) lojas.add(loja);
    }
    if ((data?.length ?? 0) < lote) break;
    inicio += lote;
  }
  return ordenarLojas(lojas);
}

export async function excluirCupom(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("coupons").delete().eq("id", id);
  if (error) throw error;
  invalidarCacheBuscaCuponsPublica();
}

// Filtros públicos aplicados diretamente no Supabase, evitando carregar todos
// os cupons a cada visita. Registros desativados no admin continuam privados.
export type FiltroPublicoCupom = "todos" | "ativos" | "vencidos" | "vence-hoje" | "relampago";

export async function listarCuponsPublicosFiltrados(
  supabase: SupabaseClient,
  opcoes: {
    pagina: number;
    porPagina: number;
    filtro: FiltroPublicoCupom;
    loja?: string;
    agora: Date;
    fimDoDiaBrasilia: Date;
  }
): Promise<{ itens: Cupom[]; total: number }> {
  const pagina = Math.max(1, Math.trunc(opcoes.pagina));
  const limite = Math.max(1, Math.min(60, Math.trunc(opcoes.porPagina)));
  const agora = opcoes.agora.toISOString();
  let query = supabase
    .from("coupons")
    .select(CAMPOS_BUSCA_PUBLICA, { count: "exact" })
    .eq("ativo", true);

  if (opcoes.loja) query = query.eq("loja", opcoes.loja);
  switch (opcoes.filtro) {
    case "ativos":
      query = query.or(`validade.is.null,validade.gte.${agora}`);
      break;
    case "vencidos":
      query = query.lt("validade", agora);
      break;
    case "vence-hoje":
      query = query.gte("validade", agora).lte("validade", opcoes.fimDoDiaBrasilia.toISOString());
      break;
    case "relampago":
      query = query.eq("relampago", true).or(`validade.is.null,validade.gte.${agora}`);
      break;
  }

  const inicio = (pagina - 1) * limite;
  const { data, error, count } = await query
    .order("criado_em", { ascending: false })
    .order("id", { ascending: false })
    .range(inicio, inicio + limite - 1);
  if (error) throw error;
  return { itens: (data ?? []).map(linhaParaCupom), total: count ?? 0 };
}

/** Lista somente nomes de lojas (não busca todo o conteúdo dos cupons). */
export async function listarLojasCuponsPublicas(supabase: SupabaseClient): Promise<string[]> {
  const lojas = new Set<string>();
  const lote = 500;
  let inicio = 0;
  while (true) {
    const { data, error } = await supabase
      .from("coupons")
      .select("loja")
      .eq("ativo", true)
      .order("loja", { ascending: true })
      .range(inicio, inicio + lote - 1);
    if (error) throw error;
    for (const item of data ?? []) {
      const loja = typeof item.loja === "string" ? item.loja.trim() : "";
      if (loja) lojas.add(loja);
    }
    if ((data?.length ?? 0) < lote) break;
    inicio += lote;
  }
  return ordenarLojas(lojas);
}

/** Atualizações pontuais sem alterar outras propriedades do cupom. */
export async function alterarSituacaoCupom(
  supabase: SupabaseClient,
  id: string,
  acao: "arquivar" | "vencer" | "reativar"
) {
  const alteracoes: Record<string, unknown> = { atualizado_em: new Date().toISOString() };
  if (acao === "arquivar") alteracoes.ativo = false;
  if (acao === "vencer") {
    alteracoes.ativo = true;
    alteracoes.validade = new Date(Date.now() - 86400000).toISOString();
  }
  if (acao === "reativar") {
    alteracoes.ativo = true;
    alteracoes.validade = null;
  }
  const { error } = await supabase.from("coupons").update(alteracoes).eq("id", id);
  if (error) throw error;
  invalidarCacheBuscaCuponsPublica();
}
