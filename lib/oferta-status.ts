import { Oferta } from "./types";

// Criar um Intl.DateTimeFormat é caro e estas funções rodam uma vez por oferta, em listas com
// centenas delas: um só formatador, e o dia de hoje recalculado no máximo uma vez por segundo.
// "en-CA" escreve a data como AAAA-MM-DD.
const formatadorDia = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dia (AAAA-MM-DD) de uma data no fuso de Brasília. */
export function diaEmBrasilia(data: string | number) {
  return formatadorDia.format(new Date(data));
}

let hojeGuardado = { segundo: -1, dia: "" };

export function hojeEmBrasilia() {
  const agora = Date.now();
  const segundo = Math.floor(agora / 1000);
  if (hojeGuardado.segundo !== segundo) hojeGuardado = { segundo, dia: diaEmBrasilia(agora) };
  return hojeGuardado.dia;
}

export function dataPromocaoJaPassou(validade?: string) {
  if (!validade) return false;
  const dataValidade = validade.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataValidade)) return false;
  return dataValidade < hojeEmBrasilia();
}

export function ofertaEstaExpirada(oferta: Pick<Oferta, "status" | "validadePromocao">) {
  return oferta.status === "expirada" || dataPromocaoJaPassou(oferta.validadePromocao);
}


function dataHoraBrasiliaParaTimestamp(valor?: string) {
  if (!valor) return NaN;
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(valor)) return new Date(valor).getTime();
  const complementoSegundos = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? ":00" : "";
  return new Date(`${valor}${complementoSegundos}-03:00`).getTime();
}

// Quantidade máxima de ofertas imperdíveis ao mesmo tempo (carrossel da Home).
// O banco tem a mesma regra: supabase/migrations/20261222_liberar_cota_destaques_vencidos.sql
export const LIMITE_DESTAQUES_IMPERDIVEIS = 10;

export function destaqueImperdivelAtivo(
  oferta: Pick<Oferta, "destaqueImperdivel" | "destaqueAte">
) {
  if (!oferta.destaqueImperdivel || !oferta.destaqueAte) return false;
  const limite = dataHoraBrasiliaParaTimestamp(oferta.destaqueAte);
  return Number.isFinite(limite) && limite > Date.now();
}
