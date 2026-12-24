import { NextResponse, type NextRequest } from "next/server";
import { normalizarOrigem, registrarConvite } from "@/lib/convites";
import { LINK_CANAL_WHATSAPP } from "@/lib/seo-brand";

export const dynamic = "force-dynamic";
// Sem isto o Next guarda a gravação em cache e só o primeiro clique igual é contado.
export const fetchCache = "force-no-store";

function redirecionarParaCanal() {
  // 307 (temporário) é intencional: permite trocar o destino no futuro
  // sem os navegadores manterem um redirecionamento permanente em cache.
  return NextResponse.redirect(LINK_CANAL_WHATSAPP, {
    status: 307,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(req: NextRequest, { params }: { params: { origem?: string[] } }) {
  await registrarConvite(req, "grupo", normalizarOrigem(params.origem?.[0]));
  return redirecionarParaCanal();
}

export function HEAD() {
  return redirecionarParaCanal();
}
