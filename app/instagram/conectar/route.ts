import { NextRequest, NextResponse } from "next/server";
import {
  buildMetaDialogUrl,
  createSignedState,
  META_CALLBACK_PATH,
  META_STATE_COOKIE,
  parseAppState,
  parsePorta,
} from "@/lib/meta-oauth";
import { paginaResultado } from "@/lib/meta-oauth-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Ponto de partida aberto pelo app desktop no navegador:
 *   https://achadosdoale.com/instagram/conectar?porta=53682&app_state=<nonce do app>
 */
export async function GET(request: NextRequest) {
  const porta = parsePorta(request.nextUrl.searchParams.get("porta"));
  const appState = parseAppState(request.nextUrl.searchParams.get("app_state"));
  if (!porta || !appState) {
    return paginaResultado({
      ok: false,
      status: 400,
      titulo: "Link de conexão inválido",
      mensagem: "Abra a conexão com o Instagram de novo pelo app Agente de Ofertas.",
    });
  }

  try {
    const { state, browserNonce } = createSignedState(porta, appState);
    const response = NextResponse.redirect(buildMetaDialogUrl(state));
    response.headers.set("Cache-Control", "no-store, private");
    response.cookies.set(META_STATE_COOKIE, browserNonce, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: META_CALLBACK_PATH,
      maxAge: 10 * 60,
    });
    return response;
  } catch {
    return paginaResultado({
      ok: false,
      status: 503,
      titulo: "Conexão indisponível",
      mensagem: "O login com Instagram ainda não está configurado no site. Tente novamente mais tarde.",
    });
  }
}
