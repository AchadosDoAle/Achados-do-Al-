import { NextResponse } from "next/server";
import { usuarioEhAdmin } from "@/lib/admin-auth";
import { autenticarAdminPorBearer } from "@/lib/admin-bearer";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { buscarPrevia, ErroComando, interpretarComando, type AlvoComando } from "@/lib/ia-comandos";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/admin/ia/comando  { comando, tela? }
 * A IA interpreta o comando e o servidor devolve a PRÉVIA do que seria
 * alterado. Nada é alterado aqui.
 */
export async function POST(req: Request) {
  // Painel do site entra por cookie; o aplicativo Android envia o login no cabeçalho.
  if (!(await usuarioEhAdmin()) && !(await autenticarAdminPorBearer(req))) return NextResponse.json({ erro: "Acesso não autorizado." }, { status: 401 });
  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return NextResponse.json({ erro: "Envie um JSON." }, { status: 400 }); }

  const comando = String(corpo.comando ?? "").trim().slice(0, 500);
  if (comando.length < 3) return NextResponse.json({ erro: "Escreva o comando." }, { status: 400 });
  const tela: AlvoComando = corpo.tela === "cupons" ? "cupons" : "ofertas";

  try {
    const plano = await interpretarComando(comando, tela);
    if (plano.acao === "nenhuma" || plano.pergunta) {
      return NextResponse.json({ plano, itens: [], total: 0 }, { headers: { "Cache-Control": "no-store" } });
    }
    const { itens, total } = await buscarPrevia(criarClienteAdmin(), plano);
    return NextResponse.json({ plano, itens, total }, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    if (erro instanceof ErroComando) return NextResponse.json({ erro: erro.message }, { status: erro.status });
    console.error("[ia/comando]", erro);
    return NextResponse.json({ erro: "Algo deu errado ao interpretar o comando." }, { status: 500 });
  }
}
