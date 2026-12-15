import { NextResponse } from "next/server";
import { usuarioEhAdmin } from "@/lib/admin-auth";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ResumoAvisosOferta = {
  total: number;
  motivos: Record<string, number>;
  ultimoEm?: string;
};

/**
 * GET /api/admin/ofertas/avisos?ids=<id>,<id>
 * Somente leitura: resume os avisos de "promoção vencida / acabou / preço
 * diferente" que os visitantes deixaram em cada oferta (tabela offer_reports).
 * A tabela não pode ser lida pelo navegador (RLS), por isso a leitura passa
 * por aqui, depois de conferir que quem pede é administrador.
 */
export async function GET(req: Request) {
  if (!(await usuarioEhAdmin())) {
    return NextResponse.json({ erro: "Acesso não autorizado." }, { status: 401 });
  }

  const ids = (new URL(req.url).searchParams.get("ids") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => UUID.test(id))
    .slice(0, 100);

  if (ids.length === 0) return NextResponse.json({ avisos: {} });

  const supabase = criarClienteAdmin();
  const { data, error } = await supabase
    .from("offer_reports")
    .select("offer_id, motivo, criado_em")
    .in("offer_id", ids);

  if (error) {
    return NextResponse.json({ erro: "Não foi possível ler os avisos." }, { status: 500 });
  }

  const avisos: Record<string, ResumoAvisosOferta> = {};
  for (const linha of data ?? []) {
    const resumo = (avisos[linha.offer_id] ??= { total: 0, motivos: {} });
    resumo.total += 1;
    resumo.motivos[linha.motivo] = (resumo.motivos[linha.motivo] ?? 0) + 1;
    if (!resumo.ultimoEm || linha.criado_em > resumo.ultimoEm) resumo.ultimoEm = linha.criado_em;
  }

  return NextResponse.json({ avisos }, { headers: { "Cache-Control": "no-store" } });
}
