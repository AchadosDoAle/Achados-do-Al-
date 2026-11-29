import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 128 * 1024;
const MAX_TEXT_LENGTH = 20_000;
const MAX_MEDIA_ITEMS = 10;
const MAX_MEDIA_DATA_LENGTH = 80 * 1024;

type MediaItem = {
  mimetype: string;
  filename: string | null;
  data?: string;
  omitted?: boolean;
};

function tokenValido(recebido: string | null, esperado: string | undefined) {
  if (!recebido || !esperado) return false;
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
  const segredo = process.env.AGENT_INGEST_TOKEN;
  const autorizacao = req.headers.get("authorization") ?? "";
  const bearer = autorizacao.startsWith("Bearer ") ? autorizacao.slice(7) : null;

  if (!tokenValido(bearer, segredo)) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  let bodyText: Awaited<ReturnType<typeof lerCorpoLimitado>>;
  try {
    bodyText = await lerCorpoLimitado(req);
  } catch {
    return NextResponse.json({ erro: "Corpo inválido" }, { status: 400 });
  }
  if (bodyText.tooLarge) {
    return NextResponse.json({ erro: "Mensagem muito grande" }, { status: 413 });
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

  const media: MediaItem[] = [];
  if (Array.isArray(body.media)) {
    for (const item of body.media.slice(0, MAX_MEDIA_ITEMS)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const value = item as Record<string, unknown>;
      if (typeof value.mimetype !== "string") continue;
      const base = {
        mimetype: value.mimetype.slice(0, 120),
        filename: typeof value.filename === "string" ? value.filename.slice(0, 200) : null,
      };
      if (value.omitted === true) {
        media.push({ ...base, omitted: true });
      } else if (typeof value.data === "string" && value.data.length <= MAX_MEDIA_DATA_LENGTH) {
        media.push({ ...base, data: value.data });
      }
    }
  }

  const timestamp =
    typeof body.messageTimestamp === "string" &&
    !Number.isNaN(Date.parse(body.messageTimestamp))
      ? new Date(body.messageTimestamp).toISOString()
      : null;
  const metadata =
    body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
      ? (body.metadata as Record<string, unknown>)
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
        source:
          typeof metadata.source === "string" ? metadata.source.slice(0, 80) : "whatsapp-web",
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
