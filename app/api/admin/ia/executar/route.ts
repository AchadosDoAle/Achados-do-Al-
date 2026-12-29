import { NextResponse } from "next/server";
import { usuarioEhAdmin } from "@/lib/admin-auth";
import { autenticarAdminPorBearer } from "@/lib/admin-bearer";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { ErroComando, executarAcao, type AcaoComando, type AlvoComando } from "@/lib/ia-comandos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/ia/executar  { alvo, acao, ids }
 * Aplica a ação que o administrador confirmou na prévia. Só ações
 * reversíveis: arquivar, restaurar ou expirar. Não chama a IA.
 */
export async function POST(req: Request) {
  // Painel do site entra por cookie; o aplicativo Android envia o login no cabeçalho.
  if (!(await usuarioEhAdmin()) && !(await autenticarAdminPorBearer(req))) return NextResponse.json({ erro: "Acesso não autorizado." }, { status: 401 });
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return NextResponse.json({ erro: "Envie um JSON." }, { status: 400 }); }

  const alvo: AlvoComando = corpo.alvo === "cupons" ? "cupons" : "ofertas";
  const acao = corpo.acao;
  if (acao !== "arquivar" && acao !== "restaurar" && acao !== "expirar") {
    return NextResponse.json({ erro: "Ação inválida." }, { status: 400 });
  }
  try {
    const { alterados } = await executarAcao(criarClienteAdmin(), alvo, acao as AcaoComando, corpo.ids);
    return NextResponse.json({ ok: true, alterados });
  } catch (erro) {
    if (erro instanceof ErroComando) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("[ia/executar]", erro);
    return NextResponse.json({ erro: "Não foi possível aplicar a ação." }, { status: 500 });
  }
}
