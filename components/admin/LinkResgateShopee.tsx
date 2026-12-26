"use client";

import { useEffect, useState } from "react";
import { criarClienteNavegador } from "@/lib/supabase/client";
import { CHAVE_RESGATE_SHOPEE, LINK_RESGATE_SHOPEE_INICIAL, consultarLinkResgateShopee } from "@/lib/cupom-shopee-config";
import { linkDeResgateValido } from "@/lib/cupom-shopee";
import { classeInput } from "./Campo";

const AVISO_SQL =
  "Falta criar a configuração no banco: rode o arquivo supabase/migrations/20261226_link_resgate_shopee.sql no SQL Editor do Supabase.";
const faltaSql = (mensagem: string) => /valor|site_config|does not exist|schema cache/i.test(mensagem);

// Link padrão que a chave "Resgate de cupom na Shopee" usa no cadastro de ofertas.
export default function LinkResgateShopee() {
  const [salvo, setSalvo] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [comErro, setComErro] = useState(false);

  function avisar(texto: string, erro = false) {
    setMensagem(texto);
    setComErro(erro);
  }

  useEffect(() => {
    let montado = true;
    consultarLinkResgateShopee(criarClienteNavegador())
      .then((valor) => {
        if (!montado) return;
        setSalvo(valor);
        setLink(valor);
      })
      .catch((erro) => {
        if (!montado) return;
        setSalvo(LINK_RESGATE_SHOPEE_INICIAL);
        setLink(LINK_RESGATE_SHOPEE_INICIAL);
        avisar(faltaSql(String(erro?.message ?? "")) ? AVISO_SQL : "Não foi possível ler o link salvo. Confira a conexão.", true);
      });
    return () => { montado = false; };
  }, []);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    const novo = link.trim();
    if (!linkDeResgateValido(novo)) {
      avisar("Cole o link completo, começando com https://", true);
      return;
    }
    setSalvando(true);
    avisar("");
    const { error } = await criarClienteNavegador()
      .from("site_config")
      .upsert({ chave: CHAVE_RESGATE_SHOPEE, ativo: true, valor: novo, atualizado_em: new Date().toISOString() });
    setSalvando(false);
    if (error) {
      avisar(faltaSql(error.message) ? AVISO_SQL : "Não foi possível salvar. Confira a conexão e tente de novo.", true);
      return;
    }
    setSalvo(novo);
    setLink(novo);
    avisar("Link salvo. Ele vale para as próximas ofertas da Shopee.");
  }

  return (
    <section aria-labelledby="admin-resgate-shopee-title">
      <div className="admin-section-heading">
        <div>
          <p className="admin-eyebrow">Cupons</p>
          <h2 id="admin-resgate-shopee-title">Resgate de cupom na Shopee</h2>
        </div>
      </div>
      <form onSubmit={salvar} noValidate className="rounded-[22px] border border-brand/10 bg-white p-5 shadow-sm">
        <label htmlFor="link-resgate-shopee" className="text-sm font-bold text-ink">Link padrão do resgate</label>
        <p className="mt-1 max-w-2xl text-xs leading-5 text-ink/55">
          É o link usado quando a chave de resgate é ligada em uma oferta da Shopee. Trocar aqui não altera as ofertas já cadastradas.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="link-resgate-shopee"
            type="url"
            inputMode="url"
            autoComplete="off"
            className={`${classeInput} min-w-0 flex-1`}
            value={link}
            disabled={salvo === null || salvando}
            onChange={(e) => setLink(e.target.value)}
            placeholder={salvo === null ? "Carregando..." : LINK_RESGATE_SHOPEE_INICIAL}
          />
          <button
            type="submit"
            disabled={salvo === null || salvando || link.trim() === salvo}
            className="admin-action shrink-0 rounded-xl border px-5 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
        </div>
        {mensagem && (
          <p role={comErro ? "alert" : "status"} className={`mt-2 text-xs font-semibold ${comErro ? "text-accent-dark" : "text-trust"}`}>{mensagem}</p>
        )}
      </form>
    </section>
  );
}
