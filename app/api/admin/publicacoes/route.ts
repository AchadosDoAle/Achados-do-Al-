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
const LEITURAS_SIMULTANEAS = 20;
const recusa = (status: number, erro: string) => NextResponse.json({ ok: false, erro }, { status });
const nomeSeguro = (chave: string) => chave.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 160);

/** O Storage responde 400 ou 404 com "Object not found" quando o arquivo não existe. Outro erro não pode virar "não publicado". */
const ehMarcaInexistente = (erro: { message?: string }) => /not.?found/i.test(erro.message || "");

/** A marca existe mesmo que o conteúdo esteja ilegível; nesse caso devolve a data atual para não publicar de novo. */
async function dataDaMarca(arquivo: Blob): Promise<string> {
  try {
    const { em } = JSON.parse(await arquivo.text());
    if (typeof em === "string" && em) return em;
  } catch { /* cai na data atual */ }
  return new Date().toISOString();
}

export async function POST(req: Request) {
  if (!(await autenticarAdminPorBearer(req))) return recusa(401, "Acesso não autorizado.");
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return recusa(400, "O corpo precisa ser um JSON."); }
  const chaves = Array.isArray(corpo.chaves) ? corpo.chaves.map((c) => String(c || "").trim()).filter(Boolean) : [];
  if (!chaves.length || chaves.length > MAX_CHAVES) return recusa(422, `Envie de 1 a ${MAX_CHAVES} chaves (campo chaves).`);
  const supabase = criarClienteAdmin({ semCache: true });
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
    // Lê só a marca de cada chave. Listar a pasta inteira a cada consulta gastava mais de 1 GB por dia de tráfego do Supabase.
    const publicadas: Record<string, string> = {};
    for (let i = 0; i < chaves.length; i += LEITURAS_SIMULTANEAS) {
      const datas = await Promise.all(chaves.slice(i, i + LEITURAS_SIMULTANEAS).map(async (chave) => {
        const { data, error } = await armazenamento.download(`${PASTA}/${nomeSeguro(chave)}`);
        if (error) return ehMarcaInexistente(error) ? { chave, em: "" } : { chave, erro: error };
        return { chave, em: await dataDaMarca(data) };
      }));
      for (const item of datas) {
        if ("erro" in item) { console.error("publicacoes: consultar falhou", item.chave, item.erro); return recusa(500, "Falha ao consultar as marcas de publicação."); }
        if (item.em) publicadas[item.chave] = item.em;
      }
    }
    return NextResponse.json({ ok: true, publicadas });
  }
  return recusa(422, 'O campo acao precisa ser "consultar" ou "marcar".');
}
