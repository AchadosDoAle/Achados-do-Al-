import { Zap } from "lucide-react";
import type { Cupom } from "@/lib/types";
import { cupomExpirado } from "@/lib/coupons-repo";
import BotaoNomeCupom from "./BotaoNomeCupom";
import BotaoCompartilharCupom from "./BotaoCompartilharCupom";
import AvisoPublicidadeML from "./AvisoPublicidadeML";
import LinkLoja from "./LinkLoja";
import DetalhesCupom from "./DetalhesCupom";
import PrazoCupom from "./PrazoCupom";
import { linkDiretoMercadoLivre } from "@/lib/mercado-livre";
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
  const produtosML = linkDiretoMercadoLivre(cupom.linkProdutos);
  const temLinkML = !expirado && Boolean(produtosML || linkDiretoMercadoLivre(cupom.linkResgate));

  return (
    <div className="cupom-sombra">
      <article
        className={`cupom ${expirado ? "cupom-esgotado" : ""}`}
        aria-label={`Cupom ${cupom.nomeCupom} da loja ${cupom.loja}`}
      >
        <div className="cupom-canhoto">
          <p className="cupom-valor">
            {temPercentual ? (
              <>
                <strong>{cupom.descontoPercentual}%</strong>
                <span>de desconto</span>
              </>
            ) : (
              <span className="cupom-valor-texto">{suavizarCaixaAlta(beneficio)}</span>
            )}
          </p>
        </div>

        <div className="cupom-corpo">
          <div className="min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
              <h3 className="min-w-0 text-lg font-bold leading-tight text-text" title={cupom.loja}>
                {cupom.loja}
              </h3>
              {relampago && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-gold/15 px-2 py-0.5 text-xs font-semibold text-gold">
                  <Zap aria-hidden="true" size={11} strokeWidth={2.2} /> Relâmpago
                </span>
              )}
              {expirado && (
                <span className="shrink-0 rounded-md bg-line/10 px-2 py-0.5 text-xs font-semibold text-text-muted">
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
            <LinkLoja
              rota={`/rc/${cupom.id}?d=produtos`}
              direto={produtosML}
              className="-mt-1 inline-flex min-h-9 items-center self-start text-[15px] font-semibold text-gold underline underline-offset-4"
            >
              {produtosML ? "Ver produtos no Mercado Livre" : "Ver produtos com esse cupom"}
            </LinkLoja>
          )}
          {temLinkML && <AvisoPublicidadeML />}
        </div>
      </article>
    </div>
  );
}
