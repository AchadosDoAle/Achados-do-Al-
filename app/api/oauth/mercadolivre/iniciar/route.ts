import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { usuarioEhAdmin } from "@/lib/admin-auth";
import {
  createPkcePair,
  encryptSecret,
  getMercadoLivreRedirectUri,
  hashOAuthValue,
} from "@/lib/mercadolivre-oauth";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await usuarioEhAdmin())) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  try {
    const clientId = process.env.MERCADOLIVRE_CLIENT_ID?.trim();
    if (!clientId) {
      return NextResponse.json({ erro: "MERCADOLIVRE_CLIENT_ID não configurado." }, { status: 503 });
    }

    const state = randomBytes(32).toString("base64url");
    const { verifier, challenge } = createPkcePair();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const supabase = criarClienteAdmin();
    const { error } = await supabase.from("mercadolivre_oauth_states").insert({
      state_hash: hashOAuthValue(state),
      code_verifier_encrypted: encryptSecret(verifier),
      expires_at: expiresAt,
    });
    if (error) {
      return NextResponse.json({ erro: "Não foi possível iniciar a autenticação." }, { status: 500 });
    }

    const authorizationUrl = new URL("https://auth.mercadolivre.com.br/authorization");
    authorizationUrl.searchParams.set("response_type", "code");
    authorizationUrl.searchParams.set("client_id", clientId);
    authorizationUrl.searchParams.set("redirect_uri", getMercadoLivreRedirectUri());
    authorizationUrl.searchParams.set("state", state);
    authorizationUrl.searchParams.set("code_challenge", challenge);
    authorizationUrl.searchParams.set("code_challenge_method", "S256");

    const response = NextResponse.redirect(authorizationUrl);
    response.cookies.set("ml_oauth_state", state, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/oauth/mercadolivre/callback",
      maxAge: 10 * 60,
    });
    return response;
  } catch {
    return NextResponse.json({ erro: "Configuração OAuth do Mercado Livre incompleta." }, { status: 503 });
  }
}
