import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 96 * 1024;

function autorizado(req: NextRequest) {
  const esperado = process.env.AGENT_INGEST_TOKEN;
  const auth = req.headers.get("authorization") ?? "";
  const recebido = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function lerCorpoLimitado(req: NextRequest) {
  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return { tooLarge: true as const };
  const reader = req.body?.getReader();
  if (!reader) return { tooLarge: false as const, raw: "" };

  const chunks: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        return { tooLarge: true as const };
      }
      chunks.push(chunk);
    }
  } finally {
    reader.releaseLock();
  }
  return { tooLarge: false as const, raw: Buffer.concat(chunks).toString("utf8") };
}

export async function POST(req: NextRequest) {
  if (!autorizado(req)) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  let bodyText: Awaited<ReturnType<typeof lerCorpoLimitado>>;
  try {
    bodyText = await lerCorpoLimitado(req);
  } catch {
    return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
  }
  if (bodyText.tooLarge) {
    return NextResponse.json({ erro: "Resultado muito grande" }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(bodyText.raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id : "";
  const leaseToken = typeof body.leaseToken === "string" ? body.leaseToken : "";
  const status = body.status;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(id) || !uuidPattern.test(leaseToken)) {
    return NextResponse.json({ erro: "id ou leaseToken inválido" }, { status: 400 });
  }
  if (status !== "review" && status !== "rejected" && status !== "error") {
    return NextResponse.json({ erro: "status inválido" }, { status: 400 });
  }

  const result = body.result;
  if (result !== undefined && result !== null &&
      (typeof result !== "object" || Array.isArray(result))) {
    return NextResponse.json({ erro: "result precisa ser um objeto" }, { status: 400 });
  }
  if (result !== undefined && Buffer.byteLength(JSON.stringify(result), "utf8") > 64 * 1024) {
    return NextResponse.json({ erro: "resultado muito grande" }, { status: 413 });
  }

  const supabase = criarClienteAdmin();
  const { data, error } = await supabase
    .from("agent_inbox")
    .update({
      status,
      agent_result: result ?? null,
      last_error: status === "error" && typeof body.error === "string"
        ? body.error.slice(0, 2000)
        : null,
      locked_until: null,
      lease_token: null,
      processed_at: status === "review" || status === "rejected"
        ? new Date().toISOString()
        : null,
    })
    .eq("id", id)
    .eq("lease_token", leaseToken)
    .eq("status", "processing")
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ erro: "Não foi possível concluir o processamento" }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ erro: "Reserva expirada ou mensagem já concluída" }, { status: 409 });
  }
  return NextResponse.json({ concluido: true }, { status: 200 });
}
