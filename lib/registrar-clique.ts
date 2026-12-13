import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

// Robôs (prévia de link do WhatsApp, buscadores, verificadores) também abrem
// /r/... e inflavam os relatórios. Eles seguem o redirecionamento, mas não contam.
const ROBOS = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|discord|skype|embedly|quora|pinterest|vkshare|w3c_validator|lighthouse|headless/i;

export function ehRobo(req: NextRequest): boolean {
  const ua = req.headers.get("user-agent") || "";
  if (!ua) return true;
  const proposito = `${req.headers.get("purpose") || ""} ${req.headers.get("sec-purpose") || ""} ${req.headers.get("x-purpose") || ""}`;
  if (/prefetch|preview/i.test(proposito)) return true;
  return ROBOS.test(ua);
}

/** Registra um clique do SITE no mesmo formato usado pelo app (platform/source/entity_type). */
export async function registrarCliqueWeb(
  supabase: SupabaseClient,
  req: NextRequest,
  alvo: { offerId?: string; couponId?: string; destino?: string }
) {
  if (ehRobo(req)) return;
  const origem = req.nextUrl.searchParams.get("origem") || req.headers.get("referer") || "site";
  const ehCupom = Boolean(alvo.couponId);
  const { error } = await supabase.from("clicks").insert({
    offer_id: alvo.offerId ?? null,
    coupon_id: alvo.couponId ?? null,
    origem: String(origem).slice(0, 500),
    source: "site",
    platform: "web",
    event_type: "click",
    entity_type: ehCupom ? "coupon" : "offer",
  });
  // Bancos sem as colunas novas (antes do SQL de analytics) continuam contando.
  if (error && !ehCupom) {
    await supabase.from("clicks").insert({ offer_id: alvo.offerId, origem: String(origem).slice(0, 500) });
  }
}
