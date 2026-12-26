"use client";

import { Copy, Share2 } from "lucide-react";
import { useState } from "react";
import { textoComResgateShopee } from "@/lib/cupom-shopee";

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
      className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-gold px-4 text-[15px] font-bold text-gold hover:bg-gold/10"
    >
      <Copy aria-hidden="true" size={17} strokeWidth={1.9} className="shrink-0" />
      {copiado ? "Cupom copiado!" : "Copiar cupom"}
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
  linkCupom,
}: {
  titulo: string;
  loja: string;
  precoAntigo?: number;
  preco?: number;
  precoPix?: boolean;
  url: string;
  linkCupom?: string;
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
    return textoComResgateShopee(linhas.join("\n"), { loja, linkCupom, linkProduto: url });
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
      className="inline-flex min-h-14 flex-[1_1_150px] items-center justify-center gap-2 rounded-lg border border-line/15 bg-card px-5 text-base font-semibold text-text hover:border-line/30"
    >
      <Share2 aria-hidden="true" size={16} strokeWidth={1.9} className="shrink-0" />
      {feedback || "Compartilhar"}
    </button>
  );
}
