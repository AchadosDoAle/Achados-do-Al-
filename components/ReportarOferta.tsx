"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Motivo = "promocao_vencida" | "produto_acabou" | "preco_divergente";

const OPCOES: Array<{ motivo: Motivo; label: string }> = [
  { motivo: "promocao_vencida", label: "Promoção vencida" },
  { motivo: "produto_acabou", label: "Produto acabou" },
  { motivo: "preco_divergente", label: "Preço diferente" },
];

export default function ReportarOferta({ ofertaId }: { ofertaId: string }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState<Motivo | null>(null);
  const [mensagem, setMensagem] = useState("");

  async function reportar(motivo: Motivo) {
    if (enviando) return;
    setEnviando(motivo);
    setMensagem("");
    try {
      const resposta = await fetch("/api/ofertas/reportar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId: ofertaId, motivo }),
      });
      const resultado = await resposta.json();
      if (!resposta.ok) throw new Error(resultado?.erro || "Falha ao registrar aviso");

      if (resultado.desativada) {
        setMensagem("Obrigado pelo aviso! A promoção foi marcada como vencida para revisão.");
        router.refresh();
      } else if (!resultado.novoAviso) {
        setMensagem("Seu aviso para esta oferta já foi registrado anteriormente.");
      } else {
        setMensagem("Obrigado! Seu aviso foi registrado e vamos verificar essa promoção.");
      }
    } catch (erro) {
      console.error(erro);
      setMensagem("Não foi possível registrar o aviso agora. Tente novamente em instantes.");
    } finally {
      setEnviando(null);
    }
  }

  return (
    <section className="mt-6 border-t border-line/[0.12] pt-5">
      <p className="text-base font-bold text-text">Encontrou algum problema com a promoção?</p>
      <p className="mt-1 text-sm leading-5 text-text-muted">
        Avise a gente se a promoção acabou, venceu ou se o preço anunciado não estiver mais disponível.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {OPCOES.map((opcao) => (
          <button key={opcao.motivo} type="button" onClick={() => reportar(opcao.motivo)} disabled={Boolean(enviando)}
            className="min-h-11 rounded-lg border border-line/15 bg-card px-3 text-sm font-semibold text-text transition-colors hover:border-danger/60 disabled:opacity-50">
            {enviando === opcao.motivo ? "Enviando..." : opcao.label}
          </button>
        ))}
      </div>
      {mensagem && <p className="entrada-suave mt-3 rounded-lg bg-bg-secondary px-3 py-2 text-sm leading-5 text-text-muted">{mensagem}</p>}
    </section>
  );
}
