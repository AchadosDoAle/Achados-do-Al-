import { NextResponse, type NextRequest } from "next/server";
import { normalizarOrigem, registrarConvite } from "@/lib/convites";
import { playStoreComOrigem } from "@/lib/app-android";
import { URL_SITE } from "@/lib/seo-brand";

export const dynamic = "force-dynamic";
// Sem isto o Next guarda a gravação em cache e só o primeiro clique igual é contado.
export const fetchCache = "force-no-store";

type Contexto = { params: { origem?: string[] } };

function redirecionarParaApp(req: NextRequest, origem: string | null) {
  // Ainda não há app para iPhone: quem chega por ele vê a página "Em breve".
  const iphone = /iPhone|iPad|iPod/i.test(req.headers.get("user-agent") || "");
  const destino = iphone ? new URL("/app/ios", URL_SITE) : playStoreComOrigem(origem ?? "site");
  return NextResponse.redirect(destino, { status: 307, headers: { "Cache-Control": "no-store" } });
}

export async function GET(req: NextRequest, { params }: Contexto) {
  const origem = normalizarOrigem(params.origem?.[0]);
  await registrarConvite(req, "baixar", origem);
  return redirecionarParaApp(req, origem);
}

export function HEAD(req: NextRequest, { params }: Contexto) {
  return redirecionarParaApp(req, normalizarOrigem(params.origem?.[0]));
}
