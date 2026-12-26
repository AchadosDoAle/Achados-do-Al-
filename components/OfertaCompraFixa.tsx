"use client";

import Preco from "./Preco";

export default function OfertaCompraFixa({ href, expirada, preco, pix = false }: { href: string; expirada: boolean; preco?: number; pix?: boolean }) {
  if (expirada) return null;
  return (
    <div className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-0 right-0 z-40 border-t border-line/10 bg-bg px-3 py-2.5 md:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="min-w-0 flex-1">
          {preco == null ? (
            <p className="text-base font-bold text-text">Ver preço na loja</p>
          ) : (
            <p className="flex items-end gap-2 text-text">
              <Preco valor={preco} className="text-[32px]" />
              {pix ? <span className="text-[13px] font-bold leading-none text-trust">no Pix</span> : null}
            </p>
          )}
        </div>
        <a href={href} target="_blank" rel="noopener noreferrer nofollow sponsored" className="inline-flex min-h-12 shrink-0 items-center rounded-lg bg-gold px-5 text-base font-bold text-on-gold">
          Acessar oferta
        </a>
      </div>
    </div>
  );
}
