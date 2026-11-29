import { NextResponse } from "next/server";
import { usuarioEhAdmin } from "@/lib/admin-auth";
import { MercadoLivreOAuthError, testMercadoLivreConnection } from "@/lib/mercadolivre-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  if (!(await usuarioEhAdmin())) {
    return NextResponse.json({ ok: false, erro: "Não autorizado" }, { status: 401 });
  }
  try {
    const account = await testMercadoLivreConnection();
    return NextResponse.json({ ok: true, conta: account });
  } catch (error) {
    const oauthError = error instanceof MercadoLivreOAuthError ? error : null;
    return NextResponse.json({
      ok: false,
      erro: oauthError?.message ?? "Falha ao testar a conexão.",
      codigo: oauthError?.code ?? "unknown",
    }, { status: oauthError?.status ?? 500 });
  }
}
