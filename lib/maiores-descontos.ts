import type { Oferta } from "./types";
import { ofertaEhBebidaAlcoolica } from "./bebida-alcoolica";

export type OfertaComDesconto = { oferta: Oferta; preco: number; desconto: number };

// Acima disso o preço antigo quase sempre foi lido errado; melhor não destacar.
const DESCONTO_MAXIMO_CONFIAVEL = 90;

/** Desconto em %, o mesmo número do selo dos cards. Sem preço antigo maior que o atual, é null. */
export function percentualDesconto(oferta: Oferta): number | null {
  const preco = oferta.precoPix ?? oferta.precoAtual;
  if (preco == null || !oferta.precoAntigo || oferta.precoAntigo <= preco) return null;
  // Arredondado para 0% não aparece como desconto.
  return Math.round(((oferta.precoAntigo - preco) / oferta.precoAntigo) * 100) || null;
}

function comDesconto(oferta: Oferta): OfertaComDesconto | null {
  const preco = oferta.precoPix ?? oferta.precoAtual;
  const desconto = percentualDesconto(oferta);
  if (preco == null || preco <= 0 || desconto === null || desconto > DESCONTO_MAXIMO_CONFIAVEL) return null;
  return { oferta, preco, desconto };
}

/** Ofertas com maior desconto percentual, sem repetir produto nem o que já está em `ignorar`. */
export function maioresDescontos(ofertas: Oferta[], ignorar: Oferta[], limite: number): OfertaComDesconto[] {
  const chave = (oferta: Oferta) => oferta.titulo.trim().toLocaleLowerCase("pt-BR");
  const vistos = new Set(ignorar.map(chave));
  const resultado: OfertaComDesconto[] = [];
  const candidatas = ofertas
    .filter((oferta) => oferta.imagemPrincipal && !ofertaEhBebidaAlcoolica(oferta))
    .map(comDesconto)
    .filter((item): item is OfertaComDesconto => item !== null)
    .sort((a, b) => b.desconto - a.desconto);
  for (const item of candidatas) {
    if (resultado.length === limite) break;
    if (vistos.has(chave(item.oferta))) continue;
    vistos.add(chave(item.oferta));
    resultado.push(item);
  }
  return resultado;
}
