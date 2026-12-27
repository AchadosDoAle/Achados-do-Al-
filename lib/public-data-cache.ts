import { gunzipSync, gzipSync } from "node:zlib";
import { unstable_cache } from "next/cache";
import { criarClientePublico } from "@/lib/supabase/public";
import { listarOfertasResumo, type SituacaoOfertas } from "@/lib/offers-repo";
import type { Oferta } from "@/lib/types";
import { listarCuponsParaBuscaPublica, listarLojasCuponsPublicas } from "@/lib/coupons-repo";

// Cache compartilhado do Next.js: ao contrário de variáveis em memória,
// reaproveita os resultados entre requisições e instâncias da aplicação.
// As ofertas ativas podem ficar no máximo 1 minuto sem atualização.
// O Next não guarda itens acima de 2 MB; compactada, a lista completa de ofertas
// cabe com folga mesmo com milhares de publicações.
async function buscarCompactadas(situacao: SituacaoOfertas): Promise<string> {
  const ofertas = await listarOfertasResumo(criarClientePublico(), situacao);
  return gzipSync(JSON.stringify(ofertas)).toString("base64");
}

function descompactar(compactadas: string): Oferta[] {
  return JSON.parse(gunzipSync(Buffer.from(compactadas, "base64")).toString("utf8"));
}

const obterAtivasCompactadas = unstable_cache(
  () => buscarCompactadas("ativas"),
  ["achados-public-offers-ativas-v1"],
  { revalidate: 60, tags: ["public-offers"] }
);

// O histórico é grande e muda pouco: uma hora de atraso não faz diferença e poupa tráfego do Supabase.
const obterEncerradasCompactadas = unstable_cache(
  () => buscarCompactadas("encerradas"),
  ["achados-public-offers-encerradas-v1"],
  { revalidate: 3600, tags: ["public-offers"] }
);

export async function obterOfertasPublicasCacheadas(): Promise<Oferta[]> {
  return descompactar(await obterAtivasCompactadas());
}

/**
 * Para páginas guardadas prontas (revalidate > 0). A resposta do Supabase já fica no cache do
 * Next pelo tempo da página e é compartilhada entre elas. O unstable_cache acima não serve aqui:
 * ao refazer a página, ele devolveria a lista antiga e a página nova já nasceria desatualizada.
 */
export async function obterOfertasPublicasDaPagina(): Promise<Oferta[]> {
  const ofertas = await listarOfertasResumo(criarClientePublico(), "ativas");
  // Tira os campos vazios (undefined), que iriam escritos um a um no HTML de cada oferta.
  return JSON.parse(JSON.stringify(ofertas));
}

export async function obterOfertasEncerradasCacheadas(): Promise<Oferta[]> {
  return descompactar(await obterEncerradasCompactadas());
}

// A busca textual precisa preservar a regra atual de pesquisa sem acentos.
// Cacheia o conjunto de cupons ativos para não percorrer lotes a cada pesquisa.
export const obterCuponsPublicosParaBuscaCacheados = unstable_cache(
  async () => listarCuponsParaBuscaPublica(criarClientePublico()),
  ["achados-public-coupons-search-v1"],
  { revalidate: 60, tags: ["public-coupons"] }
);

// A lista de lojas muda pouco e antes era reconstruída percorrendo os cupons
// em lotes em cada carregamento da página de cupons.
export const obterLojasCuponsPublicasCacheadas = unstable_cache(
  async () => listarLojasCuponsPublicas(criarClientePublico()),
  ["achados-public-coupon-stores-v1"],
  { revalidate: 600, tags: ["public-coupons", "public-coupon-stores"] }
);
