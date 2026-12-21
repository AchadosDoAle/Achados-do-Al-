import type { SupabaseClient } from "@supabase/supabase-js";

// Chave da Black Friday guardada em public.site_config (ligada/desligada pelo
// painel admin). Se a tabela ainda não existir ou a consulta falhar, a Black
// Friday fica DESLIGADA: assim nada aparece fora de época por engano.
export const CHAVE_BLACK_FRIDAY = "black_friday";

export async function consultarBlackFridayAtiva(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("site_config")
    .select("ativo")
    .eq("chave", CHAVE_BLACK_FRIDAY)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data?.ativo);
}
