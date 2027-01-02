import { criarClientePublico } from "@/lib/supabase/public";
import { ehRobo } from "@/lib/registrar-clique";
import type { NextRequest } from "next/server";

// Links de convite com origem no próprio caminho:
//   /grupo/instagram   -> canal do WhatsApp
//   /baixar/instagram  -> aplicativo
//   /instagram/bio     -> perfil do Instagram
// A origem é livre (letras, números e hífen), então dá para criar um link novo,
// como /grupo/familia, sem mexer no código.

const ORIGEM_VALIDA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ORIGEM_MAXIMA = 40;

export type DestinoConvite = "grupo" | "baixar" | "instagram";

export function normalizarOrigem(origem?: string): string | null {
  const limpa = (origem ?? "").trim().toLowerCase();
  return limpa.length <= ORIGEM_MAXIMA && ORIGEM_VALIDA.test(limpa) ? limpa : null;
}

/** Conta o clique como página acessada: só caminho e horário, sem identificar a pessoa. */
export async function registrarConvite(
  req: NextRequest,
  destino: DestinoConvite,
  origem: string | null
) {
  // O Next busca links internos antes do clique; isso não é uma visita.
  if (ehRobo(req) || req.headers.has("next-router-prefetch") || req.headers.has("rsc")) return;
  try {
    // A contagem nunca pode segurar nem impedir a ida para o canal ou para a loja.
    await criarClientePublico()
      .rpc("track_basic_pageview", { p_path: origem ? `/${destino}/${origem}` : `/${destino}` })
      .abortSignal(AbortSignal.timeout(1200));
  } catch {
    // Sem contagem, mas o convite segue funcionando.
  }
}
