import { ArrowRight, Zap } from "lucide-react";
import type { Cupom } from "@/lib/types";
import { cupomExpirado } from "@/lib/coupons-repo";
import BotaoNomeCupom from "./BotaoNomeCupom";
import BotaoCompartilharCupom from "./BotaoCompartilharCupom";
import DetalhesCupom from "./DetalhesCupom";
import PrazoCupom from "./PrazoCupom";
import LogoLojaCupom from "./LogoLojaCupom";
import { formatarDataPublicacao } from "@/lib/datas";

/** "LIMITE DE R$100" vira "Limite de R$100": menos grito no card. */
function suavizarCaixaAlta(texto: string) {
  if (texto !== texto.toLocaleUpperCase("pt-BR")) return texto;
  const minusculo = texto.toLocaleLowerCase("pt-BR").replace(/r\$/g, "R$").replace(/\boff\b/g, "OFF");
  return minusculo.charAt(0).toLocaleUpperCase("pt-BR") + minusculo.slice(1);
}

export default function CupomCard({ cupom }: { cupom: Cupom }) {
  const expirado = cupomExpirado(cupom);
  const relampago = Boolean(cupom.relampago && !expirado);
  const temPercentual = cupom.descontoPercentual != null;
  const valorCupom = cupom.valorCupom?.trim();
  const beneficio = valorCupom || (temPercentual ? `${cupom.descontoPercentual}% OFF` : "Consulte as condições");
  // Com percentual no canhoto, o valor do cupom (ex.: limite) vira a linha de apoio.
  const complemento = temPercentual && valorCupom ? suavizarCaixaAlta(valorCupom) : "";
  const linkProdutos = !expirado && cupom.linkProdutos && /^https?:\/\//i.test(cupom.linkProdutos.trim());

  return (
    <div className="animar-entrada cupom-sombra">
      <article
        className={`cupom ${expirado ? "cupom-esgotado" : ""}`}
        aria-label={`Cupom ${cupom.nomeCupom} da loja ${cupom.loja}`}
      >
        <div className="cupom-canhoto">
          <LogoLojaCupom loja={cupom.loja} />
          <p className="cupom-valor">
            {temPercentual ? (
              <>
                <strong>{cupom.descontoPercentual}%</strong>
                <span>OFF</span>
              </>
            ) : (
              <span className="cupom-valor-texto">{suavizarCaixaAlta(beneficio)}</span>
            )}
          </p>
        </div>

        <div className="cupom-corpo">
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate font-display text-base font-bold leading-tight text-text" title={cupom.loja}>
                {cupom.loja}
              </h3>
              {relampago && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[11px] font-semibold text-gold">
                  <Zap aria-hidden="true" size={11} strokeWidth={2.2} /> Relâmpago
                </span>
              )}
              {expirado && (
                <span className="shrink-0 rounded-full bg-line/10 px-2 py-0.5 text-[11px] font-semibold text-text-muted">
                  Esgotado
                </span>
              )}
            </div>
            {complemento && <p className="mt-0.5 text-sm text-text-muted">{complemento}</p>}
          </div>

          <BotaoNomeCupom
            nomeCupom={cupom.nomeCupom}
            linkResgate={cupom.linkResgate}
            cupomId={cupom.id}
            desativado={expirado}
          />

          <div className="mt-auto flex items-center justify-between gap-2">
            <PrazoCupom validade={cupom.validade} relampago={relampago} expirado={expirado} />
            <div className="-mr-1.5 flex shrink-0 items-center">
              <BotaoCompartilharCupom cupom={cupom} />
              <DetalhesCupom
                nomeCupom={cupom.nomeCupom}
                loja={cupom.loja}
                beneficio={beneficio}
                validade={cupom.validade}
                publicadoEm={cupom.publicadoEm ? formatarDataPublicacao(cupom.publicadoEm) : undefined}
                descricao={cupom.descricao}
                observacoes={cupom.observacoes}
              />
            </div>
          </div>

          {linkProdutos && (
            <a
              href={`/rc/${cupom.id}?d=produtos`}
              target="_blank"
              rel="noopener noreferrer nofollow sponsored"
              className="-mt-1 inline-flex items-center gap-1 self-start text-sm font-semibold text-gold hover:underline"
            >
              Ver produtos com esse cupom <ArrowRight aria-hidden="true" size={14} strokeWidth={2} />
            </a>
          )}
        </div>
      </article>
    </div>
  );
}
