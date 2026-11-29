import { NextResponse } from "next/server";
import { usuarioEhAdmin } from "@/lib/admin-auth";
import { getMercadoLivreConnectionStatus } from "@/lib/mercadolivre-oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await usuarioEhAdmin())) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }
  try {
    return NextResponse.json(await getMercadoLivreConnectionStatus(), {
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch {
    return NextResponse.json({ erro: "Não foi possível consultar a conexão." }, { status: 500 });
  }
}
