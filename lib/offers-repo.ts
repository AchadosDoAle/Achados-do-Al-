import { SupabaseClient } from "@supabase/supabase-js";
import { Oferta, OfertaFormValues } from "./types";
import { normalizarNomeLoja } from "./mock-data";
import { dataPromocaoJaPassou, hojeEmBrasilia } from "./oferta-status";

// O banco usa snake_case (como no modelo que você pediu); o app usa
// camelCase. Estas duas funções fazem a conversão nos dois sentidos.

export function linhaParaOferta(linha: any): Oferta {
  return {
    id: linha.id,
    slug: linha.slug,
    titulo: linha.titulo,
    loja: normalizarNomeLoja(linha.loja),
    categoria: linha.categoria,
    marca: linha.marca ?? undefined,
    modelo: linha.modelo ?? undefined,
    precoAntigo: linha.preco_antigo == null ? undefined : Number(linha.preco_antigo),
    precoAtual: linha.preco_atual == null ? undefined : Number(linha.preco_atual),
    precoPix: linha.preco_pix == null ? undefined : Number(linha.preco_pix),
    precoObservacao: linha.preco_observacao ?? undefined,
    ofereceParcelamento:
      linha.oferece_parcelamento ??
      Boolean(linha.parcelas && linha.valor_parcela),
    parcelas: linha.parcelas ?? undefined,
    valorParcela: linha.valor_parcela == null ? undefined : Number(linha.valor_parcela),
    parcelamentoSemJuros: linha.parcelamento_sem_juros ?? false,
    cupom: linha.cupom ?? undefined,
    cupomDescricao: linha.cupom_descricao ?? undefined,
    linkCupom: linha.link_cupom ?? undefined,
    freteGratis: linha.frete_gratis ?? false,
    freteCondicao: linha.frete_condicao ?? undefined,
    estoque: linha.estoque ?? undefined,
    validadePromocao: linha.validade_promocao ?? undefined,
    voltagem: linha.voltagem ?? undefined,
    cor: linha.cor ?? undefined,
    tamanho: linha.tamanho ?? undefined,
    capacidade: linha.capacidade ?? undefined,
    linkProduto: linha.link_produto,
    usarLinkRedirecionamento: linha.usar_link_redirecionamento ?? false,
    textoOriginal: linha.texto_original ?? undefined,
    textoPublicacao: linha.texto_publicacao ?? undefined,
    observacoes: linha.observacoes ?? undefined,
    imagemPrincipal: linha.imagem_principal ?? undefined,
    bebidaAlcoolica: linha.bebida_alcoolica ?? false,
    ofertaBlack: linha.oferta_black ?? false,
    destaqueImperdivel: linha.destaque_imperdivel ?? false,
    destaqueAte: isoParaDatetimeLocalBrasilia(linha.destaque_ate),
    status: linha.status,
    agendadoPara: isoParaDatetimeLocalBrasilia(linha.agendado_para),
    criadoEm: linha.criado_em,
    atualizadoEm: linha.atualizado_em,
    publicadoEm: linha.publicado_em ?? undefined,
  };
}

function datetimeLocalBrasiliaParaIso(valor?: string) {
  if (!valor) return null;
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(valor)) return new Date(valor).toISOString();
  const data = new Date(`${valor}:00-03:00`);
  return Number.isNaN(data.getTime()) ? null : data.toISOString();
}

function isoParaDatetimeLocalBrasilia(valor?: string) {
  if (!valor) return undefined;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return valor.slice(0, 16);
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(data);
  const get = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function ofertaParaLinha(valores: Partial<OfertaFormValues>) {
  return {
    titulo: valores.titulo,
    loja: valores.loja ? normalizarNomeLoja(valores.loja) : valores.loja,
    categoria: valores.categoria,
    marca: valores.marca || null,
    modelo: valores.modelo || null,
    preco_antigo: valores.precoAntigo ?? null,
    preco_atual: valores.precoAtual ?? null,
    preco_pix: valores.precoPix ?? null,
    preco_observacao: valores.precoObservacao || null,
    oferece_parcelamento: valores.ofereceParcelamento ?? false,
    parcelas: valores.parcelas ?? null,
    valor_parcela: valores.valorParcela ?? null,
    parcelamento_sem_juros: valores.parcelamentoSemJuros ?? false,
    cupom: valores.cupom || null,
    cupom_descricao: valores.cupomDescricao || null,
    link_cupom: valores.linkCupom || null,
    frete_gratis: valores.freteGratis ?? false,
    frete_condicao: valores.freteCondicao || null,
    estoque: valores.estoque || null,
    validade_promocao: valores.validadePromocao || null,
    voltagem: valores.voltagem || null,
    cor: valores.cor || null,
    tamanho: valores.tamanho || null,
    capacidade: valores.capacidade || null,
    link_produto: valores.linkProduto,
    usar_link_redirecionamento: valores.usarLinkRedirecionamento ?? false,
    texto_original: valores.textoOriginal || null,
    texto_publicacao: valores.textoPublicacao || null,
    observacoes: valores.observacoes || null,
    imagem_principal: valores.imagemPrincipal || null,
    bebida_alcoolica: valores.bebidaAlcoolica ?? false,
    oferta_black: valores.ofertaBlack ?? false,
    destaque_imperdivel: valores.destaqueImperdivel ?? false,
    destaque_ate: datetimeLocalBrasiliaParaIso(valores.destaqueAte),
    status: valores.status,
    agendado_para: datetimeLocalBrasiliaParaIso(valores.agendadoPara),
  };
}

export function gerarSlug(titulo: string) {
  return (
    titulo
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") + "-" + Math.random().toString(36).slice(2, 7)
  );
}

/** Quantas vagas de oferta imperdível estão ocupadas. Expiradas, arquivadas e com a
 * validade vencida já saíram da Home, então não contam. O gatilho do banco usa a mesma regra. */
export async function contarDestaquesOcupados(supabase: SupabaseClient, ignorarId?: string): Promise<number> {
  let consulta = supabase
    .from("offers")
    .select("id", { count: "exact", head: true })
    .eq("destaque_imperdivel", true)
    .gt("destaque_ate", new Date().toISOString())
    .not("status", "in", "(expirada,arquivada)")
    .or(`validade_promocao.is.null,validade_promocao.gte.${hojeEmBrasilia()}`);
  if (ignorarId) consulta = consulta.neq("id", ignorarId);
  const { count, error } = await consulta;
  if (error) throw error;
  return count ?? 0;
}

const CAMPOS_ADMIN_LISTA = [
  "id", "slug", "titulo", "loja", "categoria", "marca", "modelo",
  "preco_antigo", "preco_atual", "preco_pix", "preco_observacao", "cupom", "cupom_descricao", "link_cupom",
  "validade_promocao", "link_produto", "oferta_black", "destaque_imperdivel", "destaque_ate", "status", "criado_em", "atualizado_em",
  "publicado_em", "imagem_principal", "texto_publicacao"
].join(",");

const CAMPOS_ADMIN_BUSCA = [
  CAMPOS_ADMIN_LISTA,
  "texto_original", "observacoes", "voltagem", "cor",
  "tamanho", "capacidade"
].join(",");

/** Filtros do painel de ofertas. Datas no formato AAAA-MM-DD (horário de Brasília). */
export type FiltrosOfertasAdmin = {
  status?: string;
  loja?: string;
  categoria?: string;
  cadastradaDe?: string;
  cadastradaAte?: string;
};

function inicioDoDiaBrasilia(data: string) {
  return new Date(`${data}T00:00:00-03:00`).toISOString();
}

function fimDoDiaBrasilia(data: string) {
  return new Date(`${data}T23:59:59.999-03:00`).toISOString();
}

/** Mesma regra dos filtros, para aplicar na lista completa usada pela pesquisa. */
export function ofertaPassaNosFiltros(oferta: Oferta, filtros: FiltrosOfertasAdmin) {
  if (filtros.status && oferta.status !== filtros.status) return false;
  if (filtros.loja && oferta.loja !== filtros.loja) return false;
  if (filtros.categoria && oferta.categoria !== filtros.categoria) return false;
  const criada = Date.parse(oferta.criadoEm);
  if (filtros.cadastradaDe && criada < Date.parse(inicioDoDiaBrasilia(filtros.cadastradaDe))) return false;
  if (filtros.cadastradaAte && criada > Date.parse(fimDoDiaBrasilia(filtros.cadastradaAte))) return false;
  return true;
}

export async function listarOfertasPaginadas(
  supabase: SupabaseClient,
  pagina = 1,
  itensPorPagina = 30,
  filtros: FiltrosOfertasAdmin = {}
): Promise<{ itens: Oferta[]; total: number }> {
  const paginaSegura = Math.max(1, pagina);
  const limiteSeguro = Math.max(1, itensPorPagina);
  const inicio = (paginaSegura - 1) * limiteSeguro;
  const fim = inicio + limiteSeguro - 1;

  let consulta = supabase
    .from("offers")
    .select(CAMPOS_ADMIN_LISTA, { count: "exact" });

  if (filtros.status) consulta = consulta.eq("status", filtros.status);
  if (filtros.loja) consulta = consulta.eq("loja", filtros.loja);
  if (filtros.categoria) consulta = consulta.eq("categoria", filtros.categoria);
  if (filtros.cadastradaDe) consulta = consulta.gte("criado_em", inicioDoDiaBrasilia(filtros.cadastradaDe));
  if (filtros.cadastradaAte) consulta = consulta.lte("criado_em", fimDoDiaBrasilia(filtros.cadastradaAte));

  const { data, error, count } = await consulta
    .order("criado_em", { ascending: false })
    .range(inicio, fim);

  if (error) throw error;
  return {
    itens: (data ?? []).map(linhaParaOferta),
    total: count ?? 0,
  };
}

export async function listarOfertasParaBuscaAdmin(
  supabase: SupabaseClient
): Promise<Oferta[]> {
  // O PostgREST/Supabase costuma limitar uma consulta a até 1.000 linhas.
  // A pesquisa administrativa precisa alcançar também as ofertas antigas, então
  // buscamos em lotes até chegar ao fim da tabela antes de filtrar no navegador.
  const TAMANHO_LOTE = 1000;
  const acumulado: any[] = [];
  let inicio = 0;

  while (true) {
    const { data, error } = await supabase
      .from("offers")
      .select(CAMPOS_ADMIN_BUSCA)
      .order("criado_em", { ascending: false })
      .range(inicio, inicio + TAMANHO_LOTE - 1);

    if (error) throw error;
    const lote = data ?? [];
    acumulado.push(...lote);

    if (lote.length < TAMANHO_LOTE) break;
    inicio += TAMANHO_LOTE;
  }

  return acumulado.map(linhaParaOferta);
}

export async function listarOfertas(
  supabase: SupabaseClient,
  filtros?: { status?: string; apenasPublicadas?: boolean }
): Promise<Oferta[]> {
  let consulta = supabase
    .from("offers")
    .select("*")
    .order("criado_em", { ascending: false });

  if (filtros?.status) consulta = consulta.eq("status", filtros.status);
  if (filtros?.apenasPublicadas) consulta = consulta.in("status", ["publicada", "expirada"]);

  const { data, error } = await consulta;
  if (error) throw error;
  return (data ?? []).map(linhaParaOferta);
}


const CAMPOS_CARD = [
  "id", "slug", "titulo", "loja", "categoria", "marca",
  "preco_antigo", "preco_atual", "preco_pix", "oferece_parcelamento",
  "parcelas", "valor_parcela", "parcelamento_sem_juros", "cupom",
  "frete_gratis", "validade_promocao", "link_produto", "imagem_principal",
  "bebida_alcoolica", "oferta_black", "destaque_imperdivel", "destaque_ate", "status", "criado_em", "atualizado_em", "publicado_em"
].join(",");

// Cache curto e deduplicação de consultas públicas. Os dados continuam
// sincronizados pelo Realtime, com defasagem máxima local de 5 segundos.
export type SituacaoOfertas = "ativas" | "encerradas";
const ofertasResumoCache = new Map<SituacaoOfertas, { valor: Oferta[]; expiraEm: number }>();
const ofertasResumoEmAndamento = new Map<SituacaoOfertas, Promise<Oferta[]>>();

function invalidarCacheOfertasResumo() {
  ofertasResumoCache.clear();
}

// As encerradas são várias vezes mais numerosas que as ativas e só aparecem em
// "Já perdeu?"; buscar as duas juntas sobrecarrega o banco.
export async function listarOfertasResumo(
  supabase: SupabaseClient,
  situacao: SituacaoOfertas
): Promise<Oferta[]> {
  const emMemoria = ofertasResumoCache.get(situacao);
  if (emMemoria && emMemoria.expiraEm > Date.now()) return emMemoria.valor;
  const emAndamento = ofertasResumoEmAndamento.get(situacao);
  if (emAndamento) return emAndamento;

  const busca = (async () => {
    // Mesma regra de ofertaEstaExpirada (lib/oferta-status.ts).
    const hoje = hojeEmBrasilia();
    // Busca em lotes até o fim: um limite fixo aqui esconde do site as ofertas
    // mais antigas que continuam valendo.
    const TAMANHO_LOTE = 500;
    // O Map descarta repetidas, caso uma publicação entre um lote e outro desloque a lista.
    const linhas = new Map<string, any>();
    let inicio = 0;

    while (true) {
      const consulta = supabase.from("offers").select(CAMPOS_CARD);
      const filtrada = situacao === "ativas"
        ? consulta.eq("status", "publicada").or(`validade_promocao.is.null,validade_promocao.gte.${hoje}`)
        : consulta.in("status", ["publicada", "expirada"]).or(`status.eq.expirada,validade_promocao.lt.${hoje}`);
      const { data, error } = await filtrada
        .order("publicado_em", { ascending: false, nullsFirst: false })
        .order("criado_em", { ascending: false })
        .order("id", { ascending: false })
        .range(inicio, inicio + TAMANHO_LOTE - 1);
      if (error) throw error;

      const lote: any[] = data ?? [];
      for (const linha of lote) linhas.set(linha.id, linha);
      if (lote.length < TAMANHO_LOTE) break;
      inicio += TAMANHO_LOTE;
    }

    const valor = Array.from(linhas.values()).map(linhaParaOferta);
    ofertasResumoCache.set(situacao, { valor, expiraEm: Date.now() + 5_000 });
    return valor;
  })();
  ofertasResumoEmAndamento.set(situacao, busca);

  try {
    return await busca;
  } finally {
    ofertasResumoEmAndamento.delete(situacao);
  }
}

export async function listarOfertasPorIds(supabase: SupabaseClient, ids: string[]): Promise<Oferta[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("offers").select(CAMPOS_CARD).in("id", ids).limit(100);
  if (error) throw error;
  return (data ?? []).map(linhaParaOferta);
}

export async function buscarOfertaPorId(
  supabase: SupabaseClient,
  id: string
): Promise<Oferta | null> {
  const { data, error } = await supabase
    .from("offers")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data ? linhaParaOferta(data) : null;
}

export async function buscarOfertaPorSlug(
  supabase: SupabaseClient,
  slug: string
): Promise<Oferta | null> {
  const { data, error } = await supabase
    .from("offers")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data ? linhaParaOferta(data) : null;
}

export async function salvarNovaOferta(
  supabase: SupabaseClient,
  valores: OfertaFormValues,
  slug = gerarSlug(valores.titulo)
): Promise<Oferta> {
  const linha = {
    ...ofertaParaLinha(valores),
    slug,
  };
  const { data, error } = await supabase
    .from("offers")
    .insert(linha)
    .select()
    .single();
  if (error) throw error;
  invalidarCacheOfertasResumo();
  return linhaParaOferta(data);
}

/** Usado nas novas tentativas do painel: acha a oferta que uma tentativa anterior já gravou. */
export async function buscarOfertaPorSlugAdmin(
  supabase: SupabaseClient,
  slug: string
): Promise<Oferta | null> {
  const { data, error } = await supabase.from("offers").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? linhaParaOferta(data) : null;
}

export async function atualizarOferta(
  supabase: SupabaseClient,
  id: string,
  valores: OfertaFormValues
): Promise<Oferta> {
  const { data, error } = await supabase
    .from("offers")
    .update({ ...ofertaParaLinha(valores), atualizado_em: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  invalidarCacheOfertasResumo();
  return linhaParaOferta(data);
}

export async function duplicarOferta(
  supabase: SupabaseClient,
  id: string
): Promise<Oferta> {
  const original = await buscarOfertaPorId(supabase, id);
  if (!original) throw new Error("Oferta não encontrada");

  const { id: _id, slug: _slug, criadoEm, atualizadoEm, publicadoEm, ...resto } = original;
  return salvarNovaOferta(supabase, {
    ...resto,
    titulo: `${original.titulo} (cópia)`,
    status: "rascunho",
    destaqueImperdivel: false,
    destaqueAte: "",
  });
}

/** Arquiva sem apagar o registro nem alterar a data original de publicação. */
export async function arquivarOferta(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.from("offers")
    .update({
      status: "arquivada",
      agendado_para: null,
      destaque_imperdivel: false,
      destaque_ate: null,
      atualizado_em: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
  invalidarCacheOfertasResumo();
}

/** Tira a oferta do ar marcando-a como expirada (o mesmo estado que os avisos
 * dos visitantes produzem). Ela continua visível em cinza e pode ser republicada. */
export async function expirarOferta(supabase: SupabaseClient, id: string): Promise<void> {
  const { error } = await supabase.from("offers")
    .update({
      status: "expirada",
      agendado_para: null,
      destaque_imperdivel: false,
      destaque_ate: null,
      atualizado_em: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
  invalidarCacheOfertasResumo();
}

export async function excluirOferta(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("offers").delete().eq("id", id);
  if (error) throw error;
  invalidarCacheOfertasResumo();
}


export async function publicarOfertaAgora(
  supabase: SupabaseClient,
  oferta: Oferta
): Promise<Oferta> {
  const agora = new Date().toISOString();

  // Quando a oferta foi expirada pelos avisos dos visitantes, usamos a RPC
  // existente para zerar a contagem antes de colocá-la no ar novamente.
  if (oferta.status === "expirada") {
    const { error: erroReativacao } = await supabase.rpc("reactivate_offer", {
      p_offer_id: oferta.id,
    });
    if (erroReativacao) throw erroReativacao;
  }

  const atualizacoes: Record<string, unknown> = {
    status: "publicada",
    agendado_para: null,
    atualizado_em: agora,
  };

  // O carimbo de postagem representa a PRIMEIRA publicação e não pode mudar
  // em republicações. A migration também reforça essa regra no próprio banco.
  if (!oferta.publicadoEm) {
    atualizacoes.publicado_em = agora;
  }

  // Uma validade antiga faria a oferta continuar aparecendo como vencida
  // imediatamente depois da republicação. Nesse caso, removemos somente a
  // data que já passou. Validades futuras continuam intactas.
  if (dataPromocaoJaPassou(oferta.validadePromocao)) {
    atualizacoes.validade_promocao = null;
    // A vaga de imperdível foi liberada quando a validade venceu; não volta sozinha.
    atualizacoes.destaque_imperdivel = false;
    atualizacoes.destaque_ate = null;
  }

  const { data, error } = await supabase
    .from("offers")
    .update(atualizacoes)
    .eq("id", oferta.id)
    .select()
    .single();

  if (error) throw error;
  invalidarCacheOfertasResumo();
  return linhaParaOferta(data);
}


export async function reativarOfertaReportada(
  supabase: SupabaseClient,
  id: string
) {
  const { error } = await supabase.rpc("reactivate_offer", {
    p_offer_id: id,
  });
  if (error) throw error;
}
