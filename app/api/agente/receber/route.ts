import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 128 * 1024;
const MAX_TEXT_LENGTH = 20_000;
const MAX_MEDIA_ITEMS = 10;
const MAX_MEDIA_DATA_LENGTH = 80 * 1024;

function tokenValido(recebido: string | null, esperado: string | undefined) {
  if (!recebido || !esperado) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const segredo = process.env.AGENT_INGEST_TOKEN;
  const autorizacao = req.headers.get("authorization") ?? "";
  const bearer = autorizacao.startsWith("Bearer ") ? autorizacao.slice(7) : null;

  if (!tokenValido(bearer, segredo)) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ erro: "Mensagem muito grande" }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  const sourceMessageId =
    typeof body.sourceMessageId === "string" ? body.sourceMessageId.trim() : "";
  const messageText = typeof body.messageText === "string" ? body.messageText : "";
  const sourceGroupId =
    typeof body.sourceGroupId === "string" ? body.sourceGroupId.trim() : "";

  if (!sourceMessageId || sourceMessageId.length > 300) {
    return NextResponse.json({ erro: "sourceMessageId inválido" }, { status: 400 });
  }
  if (!sourceGroupId.endsWith("@g.us")) {
    return NextResponse.json({ erro: "A origem precisa ser um grupo autorizado" }, { status: 400 });
  }
  if (messageText.length > MAX_TEXT_LENGTH) {
    return NextResponse.json({ erro: "Texto excede o limite permitido" }, { status: 413 });
  }

  const media = Array.isArray(body.media)
    ? body.media.slice(0, MAX_MEDIA_ITEMS).flatMap((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return [];
        const value = item as Record<string, unknown>;
        if (
          typeof value.data !== "string" ||
          value.data.length > MAX_MEDIA_DATA_LENGTH ||
          typeof value.mimetype !== "string"
        ) return [];
        return [{
          mimetype: value.mimetype.slice(0, 120),
          filename: typeof value.filename === "string" ? value.filename.slice(0, 200) : null,
          data: value.data,
        }];
      })
    : [];
  const timestamp =
    typeof body.messageTimestamp === "string" &&
    !Number.isNaN(Date.parse(body.messageTimestamp))
      ? new Date(body.messageTimestamp).toISOString()
      : null;
  const metadata = body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
    ? body.metadata as Record<string, unknown>
    : {};

  const supabase = criarClienteAdmin();
  const { error } = await supabase.from("agent_inbox").upsert(
    {
      source_message_id: sourceMessageId,
      source_group_id: sourceGroupId.slice(0, 300),
      source_group_name:
        typeof body.sourceGroupName === "string" ? body.sourceGroupName.slice(0, 200) : null,
      sender_name: null,
      message_text: messageText,
      message_timestamp: timestamp,
      media,
      raw_metadata: {
        source: typeof metadata.source === "string" ? metadata.source.slice(0, 80) : "whatsapp-web",
        type: typeof metadata.type === "string" ? metadata.type.slice(0, 80) : null,
        historyBackfill: metadata.historyBackfill === true,
      },
    },
    { onConflict: "source_message_id", ignoreDuplicates: true }
  );

  if (error) {
    return NextResponse.json({ erro: "Não foi possível registrar a mensagem" }, { status: 500 });
  }

  return NextResponse.json({ recebido: true }, { status: 202 });
}
