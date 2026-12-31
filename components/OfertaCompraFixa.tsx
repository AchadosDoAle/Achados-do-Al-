"use client";

import AvisoPublicidadeML from "./AvisoPublicidadeML";
import LinkLoja from "./LinkLoja";
import Preco from "./Preco";

export default function OfertaCompraFixa({ rota, direto, expirada, preco, pix = false }: { rota: string; direto?: string; expirada: boolean; preco?: number; pix?: boolean }) {
  if (expirada) return null;
  return (
    <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-0 right-0 z-40 border-t border-line/10 bg-bg px-3 py-2.5 md:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="min-w-0 flex-1">
          {preco == null ? (
            <p className="text-base font-bold text-text">Ver preço na loja</p>
          ) : (
            <p className="flex flex-wrap items-end gap-x-2 text-text">
              <Preco valor={preco} className="text-[32px]" />
              {pix ? <span className="text-[13px] font-bold leading-none text-trust">no Pix</span> : null}
            </p>
          )}
        </div>
        <LinkLoja rota={rota} direto={direto} className="inline-flex min-h-12 shrink-0 items-center rounded-lg bg-gold px-5 text-base font-bold text-on-gold">
          {direto ? "Ver no Mercado Livre" : "Acessar oferta"}
        </LinkLoja>
      </div>
      {direto ? <AvisoPublicidadeML className="mx-auto mt-1.5 max-w-lg" /> : null}
    </div>
  );
}
