"use client";

import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { CHAVE_BLACK_FRIDAY, definirBlackFridayLocal } from "@/lib/black-friday";
import { consultarBlackFridayAtiva } from "@/lib/black-friday-config";

const AVISO_SQL =
  "Falta criar a configuração no banco: rode o arquivo supabase/migrations/20261221_dez_destaques_e_black_friday.sql no SQL Editor do Supabase.";

// Liga/desliga tudo da Black Friday no site e no painel: a faixa OFERTA BLACK
// nos cards e na página do produto, e a opção "Oferta Black Friday" no cadastro.
export default function ChaveBlackFriday() {
  const [ativa, setAtiva] = useState<boolean | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    let montado = true;
    consultarBlackFridayAtiva(criarClienteNavegador())
      .then((valor) => { if (montado) setAtiva(valor); })
      .catch(() => {
        if (!montado) return;
        setAtiva(false);
        setMensagem(AVISO_SQL);
      });
    return () => { montado = false; };
  }, []);

  async function alternar() {
    if (ativa === null || salvando) return;
    const novoValor = !ativa;
    setSalvando(true);
    setMensagem("");
    const { error } = await criarClienteNavegador()
      .from("site_config")
      .upsert({ chave: CHAVE_BLACK_FRIDAY, ativo: novoValor, atualizado_em: new Date().toISOString() });
    setSalvando(false);
    if (error) {
      setMensagem(/site_config|does not exist|schema cache/i.test(error.message)
        ? AVISO_SQL
        : "Não foi possível salvar. Confira a conexão e tente de novo.");
      return;
    }
    setAtiva(novoValor);
    definirBlackFridayLocal(novoValor);
    setMensagem(novoValor
      ? "Black Friday ligada. O site mostra as ofertas Black em até 1 minuto."
      : "Black Friday oculta. As marcações das ofertas ficam guardadas para a próxima vez.");
  }

  return (
    <section aria-labelledby="admin-black-friday-title">
      <div className="admin-section-heading">
        <div>
          <p className="admin-eyebrow">Campanhas</p>
          <h2 id="admin-black-friday-title">Black Friday</h2>
        </div>
      </div>
      <div className="flex flex-col gap-4 rounded-[22px] border border-zinc-700 bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-800 p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-bold">
            {ativa === null ? "Verificando..." : ativa ? "Seção Black Friday visível" : "Seção Black Friday oculta"}
          </p>
          <p className="mt-1 max-w-xl text-xs leading-5 text-zinc-300">
            Quando ligada, o site mostra a faixa <strong className="text-[#f6c843]">OFERTA BLACK</strong> nas ofertas marcadas e o cadastro de ofertas exibe a opção Black Friday. Desligada, tudo isso some sem apagar nada.
          </p>
          {mensagem && <p role="status" className="mt-2 text-xs font-semibold text-[#f6c843]">{mensagem}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(ativa)}
          aria-label="Mostrar a Black Friday no site"
          disabled={ativa === null || salvando}
          onClick={alternar}
          className={`inline-flex shrink-0 items-center gap-3 self-start rounded-full px-4 py-2 text-sm font-bold transition disabled:opacity-60 sm:self-center ${ativa ? "bg-[#f6c843] text-zinc-950 hover:bg-[#ffd55c]" : "bg-white/10 text-white ring-1 ring-white/25 hover:bg-white/15"}`}
        >
          <span className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${ativa ? "bg-zinc-950" : "bg-white/25"}`} aria-hidden="true">
            <span className={`absolute left-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${ativa ? "translate-x-5" : ""}`} />
          </span>
          {salvando ? "Salvando..." : ativa ? "Ligada" : "Desligada"}
        </button>
      </div>
    </section>
  );
}
