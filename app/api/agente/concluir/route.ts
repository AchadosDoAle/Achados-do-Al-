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

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : "";
  const status = body.status;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ erro: "id inválido" }, { status: 400 });
  }
  if (status !== "review" && status !== "rejected" && status !== "error") {
    return NextResponse.json({ erro: "status inválido" }, { status: 400 });
  }

  const result = body.result;
  if (result !== undefined && Buffer.byteLength(JSON.stringify(result), "utf8") > 64 * 1024) {
    return NextResponse.json({ erro: "resultado muito grande" }, { status: 413 });
  }

  const supabase = criarClienteAdmin();
  const { data, error } = await supabase
    .from("agent_inbox")
    .update({
      status,
      agent_result: result && typeof result === "object" && !Array.isArray(result) ? result : null,
      last_error: status === "error" && typeof body.error === "string" ? body.error.slice(0, 2000) : null,
      locked_until: null,
      processed_at: status === "review" || status === "rejected" ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .eq("status", "processing")
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ erro: "Não foi possível concluir o processamento" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ erro: "Mensagem não está reservada por este agente" }, { status: 409 });
  }
  return NextResponse.json({ concluido: true }, { status: 200 });
}
