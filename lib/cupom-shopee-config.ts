import type { SupabaseClient } from "@supabase/supabase-js";

// Link padrão do resgate de cupons da Shopee, guardado em public.site_config
// (coluna "valor") e editado na home do painel.
export const CHAVE_RESGATE_SHOPEE = "shopee_resgate_cupom";
export const LINK_RESGATE_SHOPEE_INICIAL = "https://s.shopee.com.br/5Av83Xc4XS";

export async function consultarLinkResgateShopee(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase
    .from("site_config")
    .select("valor")
    .eq("chave", CHAVE_RESGATE_SHOPEE)
    .maybeSingle();
  if (error) throw error;
  return data?.valor?.trim() || LINK_RESGATE_SHOPEE_INICIAL;
}

/** Para o cadastro: se a consulta falhar, segue com o link inicial em vez de travar a oferta. */
export async function obterLinkResgateShopee(supabase: SupabaseClient): Promise<string> {
  try {
    return await consultarLinkResgateShopee(supabase);
  } catch (erro) {
    console.error("Link de resgate da Shopee: usando o inicial.", erro);
    return LINK_RESGATE_SHOPEE_INICIAL;
  }
}
