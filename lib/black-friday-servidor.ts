import { unstable_cache } from "next/cache";
import { criarClientePublico } from "@/lib/supabase/public";
import { consultarBlackFridayAtiva } from "@/lib/black-friday-config";

// Versão para páginas do servidor. Desligada em caso de erro.
export const obterBlackFridayAtiva = unstable_cache(
  async () => consultarBlackFridayAtiva(criarClientePublico()).catch(() => false),
  ["achados-black-friday-v1"],
  { revalidate: 30, tags: ["site-config"] }
);
