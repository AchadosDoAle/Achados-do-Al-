"use client";

import { Info } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const FORMATO_VALIDADE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatarValidade(valor?: string) {
  if (!valor) return "Não informada";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : FORMATO_VALIDADE.format(data).replace(",", " às");
}

/** Informações secundárias do cupom (validade completa, postagem e termos), atrás de um toque. */
export default function DetalhesCupom({
  nomeCupom,
  loja,
  beneficio,
  validade,
  publicadoEm,
  descricao,
  observacoes,
}: {
  nomeCupom: string;
  loja: string;
  beneficio: string;
  validade?: string;
  publicadoEm?: string;
  descricao?: string;
  observacoes?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    if (!aberto) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAberto(false);
    }

    window.addEventListener("keydown", aoTeclar);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener("keydown", aoTeclar);
    };
  }, [aberto]);

  const modal = aberto ? (
    <div
      className="modal-fundo fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setAberto(false)}
      role="presentation"
    >
      <div
        className="modal-caixa relative flex max-h-[min(82dvh,760px)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line/10 bg-card shadow-2xl"
        onClick={(evento) => evento.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`termos-${nomeCupom}`}
      >
        <div className="z-10 flex shrink-0 items-start justify-between gap-4 border-b border-line/10 bg-card/95 px-5 py-4 backdrop-blur sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              {loja}
            </p>
            <h2
              id={`termos-${nomeCupom}`}
              className="mt-1 font-display text-xl font-bold text-text sm:text-2xl"
            >
              CUPOM {nomeCupom}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setAberto(false)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-line/10 text-xl text-text transition hover:bg-line/15"
            aria-label="Fechar detalhes do cupom"
          >
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="space-y-5 text-sm leading-6 text-text-muted">
            <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1.5">
              <dt>Desconto</dt>
              <dd className="font-semibold text-text">{beneficio}</dd>
              <dt>Validade</dt>
              <dd className="font-semibold text-text">{formatarValidade(validade)}</dd>
              {publicadoEm && (
                <>
                  <dt>Publicado em</dt>
                  <dd className="text-text">{publicadoEm}</dd>
                </>
              )}
            </dl>

            {descricao?.trim() && (
              <section>
                <h3 className="mb-2 font-semibold text-text">Descrição</h3>
                <p className="whitespace-pre-wrap">{descricao}</p>
              </section>
            )}

            {observacoes?.trim() && (
              <section>
                <h3 className="mb-2 font-semibold text-text">
                  Condições e observações
                </h3>
                <p className="whitespace-pre-wrap">{observacoes}</p>
              </section>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-line/10 bg-card px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setAberto(false)}
            className="w-full rounded-xl bg-gold px-4 py-3 text-sm font-bold text-on-gold"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="cupom-icone"
        aria-label={`Detalhes e termos do cupom ${nomeCupom}`}
        title="Detalhes e termos"
      >
        <Info aria-hidden="true" size={16} strokeWidth={1.9} />
      </button>

      {montado && modal ? createPortal(modal, document.body) : null}
    </>
  );
}
