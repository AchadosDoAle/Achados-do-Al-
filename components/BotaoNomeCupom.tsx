"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import { linkDiretoMercadoLivre } from "@/lib/mercado-livre";
import LinkLoja from "./LinkLoja";

export default function BotaoNomeCupom({
  nomeCupom,
  linkResgate,
  cupomId,
  desativado = false,
}: {
  nomeCupom: string;
  linkResgate?: string;
  /** Quando informado, o clique passa por /rc/<id> para entrar nos relatórios. */
  cupomId?: string;
  /** Cupom esgotado: mostra o código sem ação. */
  desativado?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  const destino = linkResgate?.trim();
  const linkValido = Boolean(destino && /^https?:\/\//i.test(destino));

  async function copiarCodigo() {
    try {
      await navigator.clipboard.writeText(nomeCupom);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  }

  let acao = null;
  if (!desativado && linkValido && destino) {
    acao = (
      <LinkLoja
        rota={cupomId ? `/rc/${cupomId}?d=resgate` : destino}
        direto={cupomId ? linkDiretoMercadoLivre(destino) : undefined}
        className="cupom-codigo-botao"
        aria-label={`Abrir página para resgatar o cupom ${nomeCupom}`}
      >
        Resgatar <ExternalLink aria-hidden="true" size={14} strokeWidth={2} />
      </LinkLoja>
    );
  } else if (!desativado) {
    acao = (
      <button
        type="button"
        onClick={copiarCodigo}
        className="cupom-codigo-botao"
        aria-label={`Copiar código do cupom ${nomeCupom}`}
      >
        {copiado ? <Check aria-hidden="true" size={14} strokeWidth={2.4} className="icone-pop" /> : <Copy aria-hidden="true" size={14} strokeWidth={2} />}
        {copiado ? "Copiado" : "Copiar"}
      </button>
    );
  }

  return (
    <div className="cupom-codigo">
      <span className="cupom-codigo-texto text-text">{nomeCupom}</span>
      {acao}
      <span className="sr-only" aria-live="polite">{copiado ? "Código copiado" : ""}</span>
    </div>
  );
}
