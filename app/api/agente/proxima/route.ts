import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function autorizado(req: NextRequest) {
  const esperado = process.env.AGENT_INGEST_TOKEN;
  const auth = req.headers.get("authorization") ?? "";
  const recebido = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!autorizado(req)) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  const { data, error } = await criarClienteAdmin().rpc("agent_claim_next");
  if (error) {
    return NextResponse.json({ erro: "Não foi possível consultar a fila" }, { status: 500 });
  }
  const message = Array.isArray(data) ? data[0] : null;
  return NextResponse.json({ mensagem: message ?? null }, { status: 200 });
}
