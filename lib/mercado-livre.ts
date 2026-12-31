const DOMINIOS_MERCADO_LIVRE = ["mercadolivre.com.br", "mercadolivre.com", "mercadolibre.com", "meli.la"];

/**
 * Devolve o link original quando ele é do Mercado Livre; senão, undefined.
 * Os Termos do Programa de Afiliados (cláusula 1.8) pedem que fique claro que o
 * link é do Mercado Livre, então ele é aberto direto, sem passar por /r ou /rc.
 */
export function linkDiretoMercadoLivre(link?: string | null): string | undefined {
  const original = link?.trim();
  if (!original) return undefined;
  try {
    const url = new URL(original);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    const host = url.hostname.toLowerCase();
    return DOMINIOS_MERCADO_LIVRE.some((d) => host === d || host.endsWith(`.${d}`)) ? original : undefined;
  } catch {
    return undefined;
  }
}
