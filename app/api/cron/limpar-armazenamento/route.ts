import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { hojeEmBrasilia } from "@/lib/oferta-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/limpar-armazenamento   (Authorization: Bearer <CRON_SECRET>)
 * Mantém o site dentro do plano gratuito do Supabase:
 *  1. guarda as 2.000 ofertas mais recentes e apaga as mais antigas que já venceram, expiraram ou foram arquivadas.
 *     Oferta ainda ativa, rascunho ou agendada nunca é apagada, por mais antiga que seja;
 *  2. apaga do Storage as fotos que nenhuma oferta usa e os cards do Instagram já publicados.
 * As marcas de publicação (pasta "marcas") não são tocadas.
 *
 * ?simular=1 só conta o que seria apagado. Se "restantes" vier acima de zero, basta chamar de novo.
 */
const BUCKET = "ofertas";
const OFERTAS_MANTIDAS = 2000;
/** Tempo para uma foto recém-enviada ser ligada à oferta, ou para o Instagram buscar o card. */
const CARENCIA_MS = 3 * 24 * 60 * 60 * 1000;
const PASTAS = ["", "produtos", "instagram"];
const LOTE_LEITURA = 1000;
const LOTE_REMOCAO = 100;
const TEMPO_MAXIMO_MS = 40_000;

export async function GET(req: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || req.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  const inicio = Date.now();
  const simular = req.nextUrl.searchParams.get("simular") === "1";
  const supabase = criarClienteAdmin();

  try {
    const ofertas = await limparOfertasAntigas(supabase, simular);
    // Tira na hora as ofertas apagadas das páginas guardadas em cache, como "Já perdeu?".
    if (!simular && ofertas > 0) revalidateTag("public-offers");
    const emUso = await fotosEmUso(supabase);
    // Sem nenhuma foto em uso, o mais provável é uma leitura errada: melhor não apagar nada.
    if (emUso.size === 0) throw new Error("Nenhuma foto em uso encontrada; limpeza cancelada.");

    const sobras = await fotosSemUso(supabase, emUso);
    const bytes = sobras.reduce((soma, foto) => soma + foto.bytes, 0);
    let removidas = 0;
    if (!simular) {
      while (removidas < sobras.length && Date.now() - inicio < TEMPO_MAXIMO_MS) {
        const lote = sobras.slice(removidas, removidas + LOTE_REMOCAO).map((foto) => foto.caminho);
        const { error } = await supabase.storage.from(BUCKET).remove(lote);
        if (error) throw error;
        removidas += lote.length;
      }
    }

    return NextResponse.json({
      simulacao: simular,
      ofertasApagadas: ofertas,
      fotosEmUso: emUso.size,
      fotosSemUso: sobras.length,
      megabytesSemUso: Math.round(bytes / 1048576),
      fotosApagadas: removidas,
      restantes: sobras.length - removidas,
    });
  } catch (erro) {
    console.error("limpar-armazenamento:", erro);
    const mensagem = erro instanceof Error ? erro.message : "Falha na limpeza.";
    return NextResponse.json({ erro: mensagem }, { status: 500 });
  }
}

async function limparOfertasAntigas(supabase: SupabaseClient, simular: boolean): Promise<number> {
  const { data: corte, error: erroCorte } = await supabase
    .from("offers").select("criado_em")
    .order("criado_em", { ascending: false }).order("id")
    .range(OFERTAS_MANTIDAS, OFERTAS_MANTIDAS);
  if (erroCorte) throw erroCorte;
  if (!corte?.length) return 0;

  const alvo = simular
    ? supabase.from("offers").select("id", { count: "exact", head: true })
    : supabase.from("offers").delete({ count: "exact" });
  const { count, error } = await alvo
    .lte("criado_em", corte[0].criado_em)
    .or(`status.in.(arquivada,expirada),and(status.eq.publicada,validade_promocao.lt.${hojeEmBrasilia()})`);
  if (error) throw error;
  return count ?? 0;
}

/** Caminhos, dentro do bucket, das fotos citadas por qualquer oferta, em qualquer status. */
async function fotosEmUso(supabase: SupabaseClient): Promise<Set<string>> {
  const marcador = `/object/public/${BUCKET}/`;
  const caminhos = new Set<string>();
  for (let inicio = 0; ; inicio += LOTE_LEITURA) {
    const { data, error } = await supabase
      .from("offers").select("imagem_principal")
      .order("id").range(inicio, inicio + LOTE_LEITURA - 1);
    if (error) throw error;
    for (const { imagem_principal: endereco } of data ?? []) {
      const posicao = typeof endereco === "string" ? endereco.indexOf(marcador) : -1;
      if (posicao < 0) continue;
      const caminho = endereco.slice(posicao + marcador.length).split(/[?#]/)[0];
      caminhos.add(caminho);
      try { caminhos.add(decodeURIComponent(caminho)); } catch { /* endereço já estava decodificado */ }
    }
    if ((data?.length ?? 0) < LOTE_LEITURA) return caminhos;
  }
}

async function fotosSemUso(supabase: SupabaseClient, emUso: Set<string>) {
  const limite = Date.now() - CARENCIA_MS;
  const sobras: { caminho: string; bytes: number }[] = [];
  for (const pasta of PASTAS) {
    for (let inicio = 0; ; inicio += LOTE_LEITURA) {
      const { data, error } = await supabase.storage.from(BUCKET)
        .list(pasta, { limit: LOTE_LEITURA, offset: inicio, sortBy: { column: "name", order: "asc" } });
      if (error) throw error;
      for (const arquivo of data ?? []) {
        // Pastas vêm sem id; só imagens entram na limpeza.
        if (!arquivo.id || !String(arquivo.metadata?.mimetype ?? "").startsWith("image/")) continue;
        const caminho = pasta ? `${pasta}/${arquivo.name}` : arquivo.name;
        const criada = Date.parse(arquivo.created_at);
        if (emUso.has(caminho) || !(criada < limite)) continue;
        sobras.push({ caminho, bytes: Number(arquivo.metadata?.size) || 0 });
      }
      if ((data?.length ?? 0) < LOTE_LEITURA) break;
    }
  }
  return sobras;
}
