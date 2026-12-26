import { NextRequest, NextResponse } from "next/server";
import {
  appCallbackUrl,
  exchangeCodeForToken,
  findInstagramAccounts,
  META_CALLBACK_PATH,
  META_STATE_COOKIE,
  MetaOAuthError,
  verifySignedState,
} from "@/lib/meta-oauth";
import { paginaResultado } from "@/lib/meta-oauth-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Erro = { motivo: string; titulo: string; mensagem: string };

const ERROS: Record<string, Erro> = {
  cancelado: {
    motivo: "cancelado",
    titulo: "Conexão cancelada",
    mensagem: "Você cancelou o login ou não deu as permissões necessárias. Volte ao app e tente de novo quando quiser.",
  },
  sem_instagram_comercial: {
    motivo: "sem_instagram_comercial",
    titulo: "Nenhum Instagram comercial encontrado",
    mensagem:
      "Sua conta precisa ser Comercial ou de Criador e estar vinculada a uma Página do Facebook. Ajuste isso no Instagram e tente de novo, marcando a Página na tela de permissões.",
  },
  sem_paginas: {
    motivo: "sem_paginas",
    titulo: "Nenhuma Página do Facebook liberada",
    mensagem:
      "Não recebemos acesso a nenhuma Página. Tente de novo e, na tela da Meta, selecione a Página ligada ao seu Instagram.",
  },
  codigo_expirado: {
    motivo: "codigo_expirado",
    titulo: "O login expirou",
    mensagem: "O código de acesso expirou ou já foi usado. Volte ao app e clique em Conectar Instagram de novo.",
  },
  falha: {
    motivo: "falha",
    titulo: "Não foi possível conectar",
    mensagem: "Algo deu errado ao falar com a Meta. Volte ao app e tente de novo em alguns instantes.",
  },
};

function limparCookie(res: NextResponse): NextResponse {
  res.cookies.set({ name: META_STATE_COOKIE, value: "", httpOnly: true, secure: true, sameSite: "lax", path: META_CALLBACK_PATH, maxAge: 0 });
  return res;
}

function erroParaApp(porta: number, appState: string, erro: Erro) {
  const url = appCallbackUrl(porta);
  url.searchParams.set("status", "erro");
  url.searchParams.set("motivo", erro.motivo);
  url.searchParams.set("app_state", appState);
  return limparCookie(paginaResultado({ ok: false, titulo: erro.titulo, mensagem: erro.mensagem, voltarPara: url.toString() }));
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const estado = verifySignedState(q.get("state"), request.cookies.get(META_STATE_COOKIE)?.value);

  // Sem state válido não sabemos (nem confiamos) para qual app devolver: só mostra a mensagem.
  if (!estado) {
    return limparCookie(
      paginaResultado({
        ok: false,
        status: 400,
        titulo: "Link de conexão inválido ou expirado",
        mensagem: "Por segurança, a conexão precisa começar pelo app e terminar no mesmo navegador em até 10 minutos. Volte ao app e tente de novo.",
      })
    );
  }

  const { p: porta, a: appState } = estado;

  if (q.get("error")) return erroParaApp(porta, appState, ERROS.cancelado);

  const code = q.get("code");
  if (!code || code.length > 4096) return erroParaApp(porta, appState, ERROS.falha);

  try {
    const token = await exchangeCodeForToken(code);
    const { contas, totalPaginas } = await findInstagramAccounts(token.access_token);
    if (totalPaginas === 0) return erroParaApp(porta, appState, ERROS.sem_paginas);
    if (contas.length === 0) return erroParaApp(porta, appState, ERROS.sem_instagram_comercial);

    const principal = contas[0];
    const url = appCallbackUrl(porta);
    url.searchParams.set("status", "ok");
    url.searchParams.set("app_state", appState);
    url.searchParams.set("access_token", token.access_token);
    if (token.expires_in) url.searchParams.set("expires_in", String(token.expires_in));
    url.searchParams.set("ig_user_id", principal.ig_user_id);
    url.searchParams.set("ig_username", principal.ig_username);
    url.searchParams.set("page_id", principal.page_id);
    url.searchParams.set("page_name", principal.page_name);
    if (contas.length > 1) {
      url.searchParams.set("contas", Buffer.from(JSON.stringify(contas)).toString("base64url"));
    }

    return limparCookie(
      paginaResultado({
        ok: true,
        titulo: "Conectado!",
        mensagem: `Instagram${principal.ig_username ? ` @${principal.ig_username}` : ""} conectado ao Agente de Ofertas. Pode fechar esta janela.`,
        voltarPara: url.toString(),
      })
    );
  } catch (e) {
    const erro = e instanceof MetaOAuthError && e.code === "codigo_expirado" ? ERROS.codigo_expirado : ERROS.falha;
    return erroParaApp(porta, appState, erro);
  }
}
