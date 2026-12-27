import { createClient } from "@supabase/supabase-js";

// Use este cliente só em código que roda no servidor (rotas de API,
// cron jobs). Ele ignora as regras de RLS, então NUNCA importe este
// arquivo em um componente que rode no navegador.
//
// semCache: o Next guarda respostas de fetch por tempo indeterminado, mesmo em rotas
// dinâmicas. Use em rotinas que decidem com base no estado atual do banco ou do Storage.
export function criarClienteAdmin({ semCache = false }: { semCache?: boolean } = {}) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false },
      ...(semCache
        ? { global: { fetch: (url: RequestInfo | URL, opcoes?: RequestInit) => fetch(url, { ...opcoes, cache: "no-store" }) } }
        : {}),
    }
  );
}
