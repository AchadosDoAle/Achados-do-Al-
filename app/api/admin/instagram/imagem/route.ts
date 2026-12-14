import { NextResponse } from "next/server";
import { autenticarAdminPorBearer } from "@/lib/admin-bearer";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/instagram/imagem
 * Hospeda a imagem (card) gerada pelo agente num endereço público https, que é o que a API do Instagram exige.
 * Cabeçalho: Authorization: Bearer <token de login do administrador>
 * Corpo JSON: { imagemBase64, imagemMime? }  (JPEG ou PNG, até 8 MB)
 * Resposta:   { ok, url }
 */
const FORMATOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png" };
const LIMITE = 8 * 1024 * 1024;
const recusa = (status: number, erro: string) => NextResponse.json({ ok: false, erro }, { status });

export async function POST(req: Request) {
  if (!(await autenticarAdminPorBearer(req))) return recusa(401, "Acesso não autorizado.");
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return recusa(400, "O corpo precisa ser um JSON."); }
  const mime = String(corpo.imagemMime || "image/jpeg").toLowerCase();
  const extensao = FORMATOS[mime];
  const bytes = Buffer.from(String(corpo.imagemBase64 || ""), "base64");
  if (!extensao || !bytes.length || bytes.length > LIMITE) return recusa(422, "Envie uma imagem JPEG ou PNG de até 8 MB (campo imagemBase64).");

  const supabase = criarClienteAdmin();
  const nome = `instagram/${crypto.randomUUID()}.${extensao}`;
  const { error } = await supabase.storage.from("ofertas").upload(nome, bytes, { contentType: mime, cacheControl: "31536000", upsert: false });
  if (error) { console.error("instagram/imagem: upload falhou", error); return recusa(500, "Falha ao enviar a imagem ao armazenamento."); }
  const { data } = supabase.storage.from("ofertas").getPublicUrl(nome);
  return NextResponse.json({ ok: true, url: data.publicUrl });
}
