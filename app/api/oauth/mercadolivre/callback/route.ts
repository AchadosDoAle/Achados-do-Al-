import { NextRequest, NextResponse } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import {
  decryptSecret,
  exchangeAuthorizationCode,
  hashOAuthValue,
  MercadoLivreOAuthError,
  saveMercadoLivreTokens,
} from "@/lib/mercadolivre-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectResult(request: NextRequest, result: "success" | "error", reason?: string) {
  const url = new URL("/admin/mercadolivre", request.url);
  url.searchParams.set("oauth", result);
  if (reason) url.searchParams.set("motivo", reason);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const state = params.get("state");
  const code = params.get("code");
  const providerError = params.get("error");

  if (providerError) return redirectResult(request, "error", "autorizacao_recusada");
  if (!state || !code || code.length > 4096 || state.length > 512) {
    return NextResponse.json({ erro: "Retorno OAuth incompleto." }, { status: 400 });
  }

  try {
    const supabase = criarClienteAdmin();
    const codeHash = hashOAuthValue(code);
    const { data: stateRow, error } = await supabase
      .from("mercadolivre_oauth_states")
      .update({
        consumed_at: new Date().toISOString(),
        authorization_code_hash: codeHash,
      })
      .eq("state_hash", hashOAuthValue(state))
      .is("consumed_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("code_verifier_encrypted")
      .maybeSingle();

    if (error || !stateRow) {
      return redirectResult(request, "error", "state_invalido_expirado_ou_reutilizado");
    }

    const verifier = decryptSecret(stateRow.code_verifier_encrypted);
    const tokens = await exchangeAuthorizationCode(code, verifier);
    await saveMercadoLivreTokens(tokens);
    return redirectResult(request, "success");
  } catch (error) {
    if (error instanceof MercadoLivreOAuthError) {
      const reason = error.code === "invalid_grant" ? "codigo_expirado_ou_reutilizado" : "falha_na_autenticacao";
      return redirectResult(request, "error", reason);
    }
    return redirectResult(request, "error", "falha_interna");
  }
}
