import { NextResponse } from "next/server";
import { autenticarAdminPorBearer } from "@/lib/admin-bearer";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { CATEGORIAS_ADMIN } from "@/lib/mock-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/ofertas/corrigir-titulo
 * Corrige o NOME de uma oferta já publicada (usado pelo agente para consertar títulos errados).
 * Cabeçalho: Authorization: Bearer <token de login do administrador>
 * Corpo JSON: { id, tituloAntigo, titulo, categoria? }
 *  - só altera se o título atual for exatamente "tituloAntigo" (evita sobrescrever uma edição feita à mão);
 *  - o endereço (slug) e o link curto /p/código NÃO mudam;
 *  - troca o nome antigo também no texto da oferta.
 */
const caixaAlta = (v: unknown) => String(v ?? "").trim().toLocaleUpperCase("pt-BR");
const recusa = (status: number, erro: string) => NextResponse.json({ ok: false, erro }, { status });

export async function POST(req: Request) {
  if (!(await autenticarAdminPorBearer(req))) return recusa(401, "Acesso não autorizado.");
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return recusa(400, "O corpo precisa ser um JSON."); }

  const id = String(corpo.id ?? "").trim();
  const tituloAntigo = String(corpo.tituloAntigo ?? "").trim();
  const titulo = caixaAlta(corpo.titulo);
  if (!id || !tituloAntigo || titulo.length < 6) return recusa(400, "Envie id, tituloAntigo e titulo (mínimo 6 letras).");
  if (titulo.toLocaleUpperCase("pt-BR") === tituloAntigo.toLocaleUpperCase("pt-BR")) return recusa(422, "O título novo é igual ao antigo.");

  const supabase = criarClienteAdmin();
  const { data: atual, error: erroLeitura } = await supabase.from("offers").select("id, titulo, categoria, texto_original, texto_publicacao").eq("id", id).maybeSingle();
  if (erroLeitura) return recusa(500, "Não consegui ler a oferta: " + erroLeitura.message);
  if (!atual) return recusa(404, "Oferta não encontrada.");
  if (String(atual.titulo || "").trim().toLocaleUpperCase("pt-BR") !== tituloAntigo.toLocaleUpperCase("pt-BR")) {
    return recusa(409, `O título atual ("${atual.titulo}") já não é "${tituloAntigo}"; não alterei.`);
  }

  const trocar = (t: unknown) => (typeof t === "string" ? t.split(tituloAntigo).join(titulo).split(tituloAntigo.toLocaleUpperCase("pt-BR")).join(titulo) : t);
  const mudancas: Record<string, unknown> = {
    titulo,
    texto_original: trocar(atual.texto_original),
    texto_publicacao: trocar(atual.texto_publicacao),
    atualizado_em: new Date().toISOString(),
  };
  const categoria = String(corpo.categoria ?? "").trim();
  if (categoria && CATEGORIAS_ADMIN.includes(categoria) && /^(diversos|outras)?$/i.test(String(atual.categoria || "").trim())) mudancas.categoria = categoria;

  const { data: nova, error } = await supabase.from("offers").update(mudancas).eq("id", id).select("id, slug, titulo, categoria").single();
  if (error || !nova) return recusa(500, "Não foi possível salvar: " + (error?.message || "sem resposta"));
  return NextResponse.json({ ok: true, id: nova.id, slug: nova.slug, titulo: nova.titulo, categoria: nova.categoria });
}
