import { NextResponse } from "next/server";
import { autenticarAdminPorBearer } from "@/lib/admin-bearer";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/publicacoes
 * Registro COMPARTILHADO do que já foi publicado (canal do WhatsApp, Instagram, status), para que dois computadores com o app
 * (trabalho e casa) não publiquem a mesma coisa duas vezes. Cada marca é um arquivo minúsculo em ofertas/marcas/<chave>.
 * Cabeçalho: Authorization: Bearer <token de login do administrador>
 * Corpo JSON:
 *   { acao: "consultar", chaves: string[] } -> { ok, publicadas: { <chave>: <data ISO> } }  (só as que já têm marca)
 *   { acao: "marcar", chaves: string[], por?: string } -> { ok, marcadas }
 */
const PASTA = "marcas";
const MAX_CHAVES = 200;
const recusa = (status: number, erro: string) => NextResponse.json({ ok: false, erro }, { status });
const nomeSeguro = (chave: string) => chave.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 160);

export async function POST(req: Request) {
  if (!(await autenticarAdminPorBearer(req))) return recusa(401, "Acesso não autorizado.");
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return recusa(400, "O corpo precisa ser um JSON."); }
  const chaves = Array.isArray(corpo.chaves) ? corpo.chaves.map((c) => String(c || "").trim()).filter(Boolean) : [];
  if (!chaves.length || chaves.length > MAX_CHAVES) return recusa(422, `Envie de 1 a ${MAX_CHAVES} chaves (campo chaves).`);
  const supabase = criarClienteAdmin();
  const armazenamento = supabase.storage.from("ofertas");

  if (corpo.acao === "marcar") {
    const por = String(corpo.por || "").slice(0, 60);
    const conteudo = Buffer.from(JSON.stringify({ em: new Date().toISOString(), por }));
    let marcadas = 0;
    for (const chave of chaves) {
      const { error } = await armazenamento.upload(`${PASTA}/${nomeSeguro(chave)}`, conteudo, { contentType: "application/json", cacheControl: "0", upsert: true });
      if (error) { console.error("publicacoes: marcar falhou", chave, error); return recusa(500, "Falha ao gravar a marca de publicação."); }
      marcadas++;
    }
    return NextResponse.json({ ok: true, marcadas });
  }

  if (corpo.acao === "consultar") {
    const procuradas = new Map(chaves.map((c) => [nomeSeguro(c), c]));
    const publicadas: Record<string, string> = {};
    for (let pagina = 0; pagina < 10 && procuradas.size > Object.keys(publicadas).length; pagina++) {
      const { data, error } = await armazenamento.list(PASTA, { limit: 1000, offset: pagina * 1000, sortBy: { column: "created_at", order: "desc" } });
      if (error) { console.error("publicacoes: consultar falhou", error); return recusa(500, "Falha ao consultar as marcas de publicação."); }
      for (const arq of data || []) {
        const chave = procuradas.get(arq.name);
        if (chave) publicadas[chave] = String(arq.updated_at || arq.created_at || "");
      }
      if (!data || data.length < 1000) break;
    }
    return NextResponse.json({ ok: true, publicadas });
  }
  return recusa(422, 'O campo acao precisa ser "consultar" ou "marcar".');
}
