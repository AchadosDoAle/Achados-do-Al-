"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Store } from "lucide-react";
import { Oferta } from "@/lib/types";
import { ehFavorito, alternarFavorito } from "@/lib/favoritos";
import { ofertaEstaExpirada } from "@/lib/oferta-status";
import { ofertaEhBebidaAlcoolica } from "@/lib/bebida-alcoolica";
import { useBlackFridayAtiva } from "@/lib/black-friday";

function formatarPreco(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function OfferCard({ oferta, atraso = 0 }: { oferta: Oferta; atraso?: number }) {
  const [favorito, setFavorito] = useState(false);
  const expirada = ofertaEstaExpirada(oferta);
  const bebidaAlcoolica = ofertaEhBebidaAlcoolica(oferta);
  const blackFridayAtiva = useBlackFridayAtiva();

  useEffect(() => {
    setFavorito(ehFavorito(oferta.id));
  }, [oferta.id]);

  const precoPrincipal = oferta.precoPix ?? oferta.precoAtual;
  const desconto =
    !expirada &&
    precoPrincipal != null &&
    oferta.precoAntigo &&
    oferta.precoAntigo > precoPrincipal
      ? Math.round(((oferta.precoAntigo - precoPrincipal) / oferta.precoAntigo) * 100)
      : null;

  return (
    <div
      className="offer-card-modern relative mx-auto flex h-full w-full max-w-[220px] min-w-0 flex-col animar-entrada overflow-hidden rounded-2xl bg-card ring-1 ring-line/[0.08]"
      style={{ animationDelay: `${Math.min(atraso, 8) * 0.05}s` }}
    >
      <button
        aria-label="Favoritar oferta"
        onClick={(e) => {
          e.preventDefault();
          setFavorito(alternarFavorito(oferta.id).includes(oferta.id));
        }}
        className={`btn-icon-modern absolute left-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm backdrop-blur ${favorito ? "bg-gold text-on-gold" : "bg-bg/70 text-text ring-1 ring-line/10"}`}
      >
        <Heart aria-hidden="true" size={15} strokeWidth={2} fill={favorito ? "currentColor" : "none"} className={favorito ? "icone-pop" : undefined} />
      </button>

      <Link href={`/oferta/${oferta.slug}`} className="group flex min-h-0 flex-1 flex-col">
        <div className="relative aspect-[4/5] overflow-hidden bg-white">
          <img
            loading="lazy"
            decoding="async"
            src={oferta.imagemPrincipal || "/icon.png"}
            alt={oferta.titulo}
            className={`h-full w-full transition-transform duration-500 ease-out group-hover:scale-105 ${
              oferta.imagemPrincipal ? "object-cover" : "object-contain p-8 opacity-70"
            } ${expirada ? "grayscale opacity-60" : ""}`}
          />
          {bebidaAlcoolica ? (
            <span className="absolute bottom-2 right-2 z-10 rounded-full border border-line/20 bg-[#4b1f24]/90 px-2 py-1 text-[8px] font-bold uppercase tracking-[0.06em] text-white shadow-md backdrop-blur-sm">
              18+ · Bebida alcoólica
            </span>
          ) : null}
          {!expirada && desconto ? (
            <span className="absolute right-2 top-2 z-10 rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-on-gold">
              -{desconto}%
            </span>
          ) : null}
          {!expirada && blackFridayAtiva && oferta.ofertaBlack ? (
            <span
              className={`absolute left-0 z-10 bg-black py-1 pl-3 pr-4 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#f6c843] shadow-md ${desconto ? "top-12" : "top-2"}`}
              style={{ clipPath: "polygon(0 0, 100% 0, 88% 50%, 100% 100%, 0 100%)" }}
            >
              OFERTA BLACK
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:p-3.5">
          {/* Título inteiro, sem corte: o card cresce conforme o tamanho do nome. */}
          <span className="block break-words text-[13px] font-medium leading-snug text-text sm:text-[13.5px]">{oferta.titulo}</span>

          <div className="min-h-[5rem] pt-1">
            {oferta.precoAntigo && (
              <span className={`block text-xs line-through ${expirada ? "text-text-muted/45" : "text-text-muted"}`}>
                {formatarPreco(oferta.precoAntigo)}
              </span>
            )}

            {oferta.precoPix != null ? (
              <>
                <span className={`offer-card-price block text-base font-bold leading-tight sm:text-lg ${expirada ? "text-text-muted" : "text-trust"}`}>
                  {expirada ? "ESGOTADO · " : ""}{formatarPreco(oferta.precoPix)}
                </span>
                <span className={`block text-[11px] font-semibold ${expirada ? "text-text-muted/50" : "text-trust/80"}`}>
                  no Pix
                </span>
                {oferta.precoAtual != null && (
                  <span className="mt-1 block text-xs text-text-muted">
                    {formatarPreco(oferta.precoAtual)}{oferta.ofereceParcelamento ? " parcelado" : " preço atual"}
                  </span>
                )}
              </>
            ) : oferta.precoAtual != null ? (
              <span className={`offer-card-price text-base font-bold leading-tight sm:text-lg ${expirada ? "text-text-muted" : "text-gold"}`}>
                {expirada ? "ESGOTADO · " : ""}{formatarPreco(oferta.precoAtual)}
              </span>
            ) : (
              <span className="text-sm font-semibold text-text-muted">Consulte o preço no site</span>
            )}
          </div>

          <div className="mt-1 flex min-h-[2.15rem] items-start">
            {oferta.cupom ? (
              <span className={`inline-block w-fit max-w-full break-words rounded-md px-2 py-1 text-[11px] leading-snug font-semibold ${expirada ? "bg-line/5 text-text-muted/60" : "bg-trust/15 text-trust"}`}>
                Cupom {oferta.cupom}
              </span>
            ) : null}
          </div>

          <span className="mt-auto flex min-h-5 min-w-0 items-center gap-1.5 pt-2 text-[11px] font-medium uppercase tracking-[0.08em] text-text-muted">
            <Store aria-hidden="true" size={14} strokeWidth={1.75} className="shrink-0" />
            <span className="truncate">{oferta.loja}</span>
          </span>
          <span className={`mt-2 mb-1 flex min-h-[40px] items-center justify-center rounded-full px-2 py-2.5 text-center text-xs font-semibold leading-tight transition-colors duration-200 ${expirada ? "bg-line/10 text-text-muted" : "bg-gold/[0.12] text-gold-light group-hover:bg-gold group-hover:text-on-gold"}`}>
            {expirada ? "Ver oferta esgotada" : "Acessar promoção"}
          </span>
        </div>
      </Link>
    </div>
  );
}
