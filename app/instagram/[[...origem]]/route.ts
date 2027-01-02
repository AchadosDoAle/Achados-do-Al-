import { NextResponse, type NextRequest } from "next/server";
import { normalizarOrigem, registrarConvite } from "@/lib/convites";
import { INSTAGRAM_URL } from "@/lib/seo-brand";

export const dynamic = "force-dynamic";
// Sem isto o Next guarda a gravação em cache e só o primeiro clique igual é contado.
export const fetchCache = "force-no-store";

function redirecionarParaInstagram() {
  return NextResponse.redirect(INSTAGRAM_URL, {
    status: 307,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(req: NextRequest, { params }: { params: { origem?: string[] } }) {
  await registrarConvite(req, "instagram", normalizarOrigem(params.origem?.[0]));
  return redirecionarParaInstagram();
}

export function HEAD() {
  return redirecionarParaInstagram();
}
