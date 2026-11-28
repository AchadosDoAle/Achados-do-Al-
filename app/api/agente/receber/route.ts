import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 128 * 1024;
const MAX_TEXT_LENGTH = 20_000;
const MAX_MEDIA_ITEMS = 10;

function tokenValido(recebido: string | null, esperado: string | undefined) {
  if (!recebido || !esperado) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const segredo = process.env.AGENT_INGEST_TOKEN;
  const autorizacao = req.headers.get("authorization") ?? "";
  const bearer = autorizacao.startsWith("Bearer ")
    ? autorizacao.slice(7)
    : null;

  if (!tokenValido(bearer, segredo)) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  const tamanho = Number(req.headers.get("content-length") ?? 0);
  if (tamanho > MAX_BODY_BYTES) {
    return NextResponse.json({ erro: "Mensagem muito grande" }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const sourceMessageId =
    typeof body.sourceMessageId === "string" ? body.sourceMessageId.trim() : "";
  const messageText =
    typeof body.messageText === "string" ? body.messageText : "";

  if (!sourceMessageId || sourceMessageId.length > 300) {
    return NextResponse.json({ erro: "sourceMessageId inválido" }, { status: 400 });
  }
  if (messageText.length > MAX_TEXT_LENGTH) {
    return NextResponse.json({ erro: "Texto excede o limite permitido" }, { status: 413 });
  }

  const media = Array.isArray(body.media) ? body.media.slice(0, MAX_MEDIA_ITEMS) : [];
  const timestamp =
    typeof body.messageTimestamp === "string" &&
    !Number.isNaN(Date.parse(body.messageTimestamp))
      ? new Date(body.messageTimestamp).toISOString()
      : null;

  const supabase = criarClienteAdmin();
  const { error } = await supabase.from("agent_inbox").upsert(
    {
      source_message_id: sourceMessageId,
      source_group_id: typeof body.sourceGroupId === "string" ? body.sourceGroupId.slice(0, 300) : null,
      source_group_name: typeof body.sourceGroupName === "string" ? body.sourceGroupName.slice(0, 200) : null,
      sender_name: typeof body.senderName === "string" ? body.senderName.slice(0, 200) : null,
      message_text: messageText,
      message_timestamp: timestamp,
      media,
      raw_metadata: body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
        ? body.metadata
        : {},
    },
    { onConflict: "source_message_id", ignoreDuplicates: true }
  );

  if (error) {
    return NextResponse.json({ erro: "Não foi possível registrar a mensagem" }, { status: 500 });
  }

  return NextResponse.json({ recebido: true, duplicataIgnorada: false }, { status: 202 });
}
