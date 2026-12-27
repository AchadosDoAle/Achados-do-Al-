import type { SupabaseClient } from "@supabase/supabase-js";
import type { Cupom } from "./types";
import { buscarCupomPorFaixaDeId, buscarCupomPorId } from "./coupons-repo";
import { URL_SITE } from "./seo-brand";

// O código curto guarda os 10 primeiros dígitos do id (40 bits) em 8 letras/números
// minúsculos, como o das ofertas: achadosdoale.com/c/ab12cd34.
const DIGITOS_DO_ID = 10;
const TAMANHO_CODIGO = 8;
const CODIGO_CURTO_REGEX = /^[a-z0-9]{8}$/;

/** Menor e maior id que geram este código curto. */
function faixaDeIds(codigo: string) {
  if (!CODIGO_CURTO_REGEX.test(codigo)) return null;
  const inicio = Number.parseInt(codigo, 36).toString(16).padStart(DIGITOS_DO_ID, "0");
  if (inicio.length > DIGITOS_DO_ID) return null;
  return { de: hexParaUuid(inicio.padEnd(32, "0")), ate: hexParaUuid(inicio.padEnd(32, "f")) };
}

function hexParaUuid(hex: string) {
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Links já compartilhados antes usam o id inteiro (22 caracteres) e continuam valendo. */
function codigoParaUuid(codigo: string) {
  if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(codigo)) return codigo;
  if (!/^[A-Za-z0-9_-]{20,24}$/.test(codigo)) return null;

  try {
    const base64 = codigo.replace(/-/g, "+").replace(/_/g, "/");
    const preenchido = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binario = atob(preenchido);
    if (binario.length !== 16) return null;
    const hex = Array.from(binario)
      .map((char) => char.charCodeAt(0).toString(16).padStart(2, "0"))
      .join("");
    return hexParaUuid(hex);
  } catch {
    return null;
  }
}

export function codigoCurtoDoCupom(id: string) {
  const hex = id.replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return id;
  return Number.parseInt(hex.slice(0, DIGITOS_DO_ID), 16).toString(36).padStart(TAMANHO_CODIGO, "0");
}

export function urlCurtaDoCupom(id: string) {
  return `${URL_SITE}/c/${codigoCurtoDoCupom(id)}`;
}

export function formatarValidadeCupom(validade?: string) {
  if (!validade) return "Consulte as condições";
  const iso = validade.slice(0, 10);
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : validade;
}

export function beneficioCupom(cupom: Pick<Cupom, "descontoPercentual" | "valorCupom">) {
  if (cupom.descontoPercentual != null) return `${cupom.descontoPercentual}% DE DESCONTO`;
  return cupom.valorCupom?.trim() || undefined;
}

export async function buscarCupomPorCodigoCurto(
  supabase: SupabaseClient,
  codigo: string
): Promise<Cupom | null> {
  const codigoLimpo = codigo.trim();
  const faixa = faixaDeIds(codigoLimpo.toLowerCase());
  if (faixa) return buscarCupomPorFaixaDeId(supabase, faixa.de, faixa.ate);

  const id = codigoParaUuid(codigoLimpo);
  if (!id) return null;
  return buscarCupomPorId(supabase, id);
}
