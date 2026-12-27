"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Oferta } from "@/lib/types";
import { ehFavorito, alternarFavorito } from "@/lib/favoritos";
import { ofertaEstaExpirada } from "@/lib/oferta-status";
import { percentualDesconto } from "@/lib/maiores-descontos";
import { ofertaEhBebidaAlcoolica } from "@/lib/bebida-alcoolica";
import { useBlackFridayAtiva } from "@/lib/black-friday";
import Preco, { precoEmReais } from "./Preco";

export default function OfferCard({ oferta }: { oferta: Oferta }) {
  const [favorito, setFavorito] = useState(false);
  const expirada = ofertaEstaExpirada(oferta);
  const bebidaAlcoolica = ofertaEhBebidaAlcoolica(oferta);
  const blackFridayAtiva = useBlackFridayAtiva();

  useEffect(() => {
    setFavorito(ehFavorito(oferta.id));
  }, [oferta.id]);

  const desconto = expirada ? null : percentualDesconto(oferta);

  const preco = oferta.precoPix ?? oferta.precoAtual;
  const ehPix = oferta.precoPix != null;

  return (
    <article className="relative flex h-full w-full min-w-0 flex-col">
      <button
        type="button"
        aria-label="Favoritar oferta"
        aria-pressed={favorito}
        onClick={() => setFavorito(alternarFavorito(oferta.id).includes(oferta.id))}
        className="absolute right-0 top-0 z-10 grid h-11 w-11 place-items-center"
      >
        <span className={`grid h-8 w-8 place-items-center rounded-full ${favorito ? "bg-gold text-on-gold" : "bg-white/85 text-[#1c162e]"}`}>
          <Heart aria-hidden="true" size={18} strokeWidth={2} fill={favorito ? "currentColor" : "none"} className={favorito ? "icone-pop" : undefined} />
        </span>
      </button>

      {/* O card inteiro é o link; a imagem fica sem alt porque o título vem logo abaixo. */}
      <Link href={`/oferta/${oferta.slug}`} prefetch={false} className="group flex min-h-0 flex-1 flex-col rounded-[10px]">
        <span className="relative block aspect-square overflow-hidden rounded-[10px] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            loading="lazy"
            decoding="async"
            src={oferta.imagemPrincipal || "/icon.png"}
            alt=""
            className={`h-full w-full object-contain ${oferta.imagemPrincipal ? "p-2.5" : "p-8 opacity-70"} ${expirada ? "opacity-60 grayscale" : ""}`}
          />
          {bebidaAlcoolica ? (
            <span className="absolute bottom-2 right-2 rounded-md bg-[#4b1f24] px-2 py-1 text-[11px] font-bold leading-none text-white">
              18+ Bebida alcoólica
            </span>
          ) : null}
          {!expirada && blackFridayAtiva && oferta.ofertaBlack ? (
            <span
              className="absolute left-0 top-2 bg-black py-1.5 pl-3 pr-5 text-[11px] font-extrabold leading-none text-[#f6c843]"
              style={{ clipPath: "polygon(0 0, 100% 0, 88% 50%, 100% 100%, 0 100%)" }}
            >
              Oferta Black
            </span>
          ) : null}
        </span>

        {preco != null ? (
          <span className={`mt-3 flex flex-wrap items-end gap-x-2 gap-y-1 text-[13px] font-bold leading-none ${expirada ? "text-text-muted" : "text-text"}`}>
            <Preco valor={preco} className="text-[29px] md:text-[32px]" />
            {expirada ? <span>Esgotado</span> : ehPix ? <span className="text-trust">no Pix</span> : null}
          </span>
        ) : (
          <span className="mt-3 text-[15px] font-bold text-text">{expirada ? "Esgotado" : "Ver preço na loja"}</span>
        )}

        {oferta.precoAntigo ? (
          <span className="mt-1.5 flex flex-wrap gap-x-2 text-sm leading-snug text-text-muted">
            <s>{precoEmReais(oferta.precoAntigo)}</s>
            {desconto ? <b className="font-bold text-text">-{desconto}%</b> : null}
          </span>
        ) : null}
        {ehPix && oferta.precoAtual != null ? (
          <span className="mt-0.5 text-[13px] leading-snug text-text-muted">
            {precoEmReais(oferta.precoAtual)} {oferta.ofereceParcelamento ? "parcelado" : "sem Pix"}
          </span>
        ) : null}

        {/* Título inteiro, sem corte: o card cresce conforme o tamanho do nome. */}
        <span className="mt-2 block break-words text-[15px] leading-snug text-text transition-colors group-hover:text-gold">{oferta.titulo}</span>

        {oferta.cupom ? (
          <span className={`selo-cupom mt-2.5 max-w-full self-start break-words ${expirada ? "opacity-60" : ""}`}>Cupom {oferta.cupom}</span>
        ) : null}

        <span className="mt-auto truncate pt-2.5 text-sm text-text-muted">{oferta.loja}</span>
      </Link>
    </article>
  );
}
