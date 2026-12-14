"use client";

import { Share2, Tag } from "lucide-react";
import { useState } from "react";

export function BotaoCopiarCupom({ cupom }: { cupom: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    await navigator.clipboard.writeText(cupom);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <button
      onClick={copiar}
      className="inline-flex items-center gap-1.5 rounded-lg bg-trust/15 px-4 py-2 text-sm font-medium text-trust"
    >
      <Tag aria-hidden="true" size={15} strokeWidth={1.9} className="shrink-0" />
      {copiado ? "Cupom copiado!" : `Copiar cupom ${cupom}`}
    </button>
  );
}

export function BotaoCompartilhar({
  titulo,
  loja,
  precoAntigo,
  preco,
  precoPix,
  url,
}: {
  titulo: string;
  loja: string;
  precoAntigo?: number;
  preco?: number;
  precoPix?: boolean;
  url: string;
}) {
  const [feedback, setFeedback] = useState("");

  function formatar(valor: number) {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function montarTexto() {
    const linhas = [`🛍️ *${titulo}*`];
    if (preco != null) {
      if (precoAntigo != null && precoAntigo > preco) {
        linhas.push(`💰 ~DE ${formatar(precoAntigo)}~ - *POR ${formatar(preco)}*${precoPix ? " no Pix" : ""}`);
      } else {
        linhas.push(`💰 *POR ${formatar(preco)}*${precoPix ? " no Pix" : ""}`);
      }
    }
    linhas.push(`🏪 ${loja}`);
    linhas.push("");
    linhas.push(`🔗 ${url}`);
    return linhas.join("\n");
  }

  async function compartilhar() {
    const texto = montarTexto();
    try {
      if (navigator.share) {
        // O link vai dentro do texto para o WhatsApp não descartar nome/preço
        // e, ao mesmo tempo, conseguir montar a prévia Open Graph do link curto.
        await navigator.share({ title: titulo, text: texto });
        setFeedback("Compartilhado!");
      } else {
        await navigator.clipboard.writeText(texto);
        setFeedback("Copiado!");
      }
      setTimeout(() => setFeedback(""), 2000);
    } catch {
      // Usuário cancelou o compartilhamento.
    }
  }

  return (
    <button
      onClick={compartilhar}
      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl2 bg-card px-4 py-3 text-sm font-medium text-text ring-1 ring-line/10 hover:ring-gold/40"
    >
      <Share2 aria-hidden="true" size={16} strokeWidth={1.9} className="shrink-0" />
      {feedback || "Compartilhar"}
    </button>
  );
}
