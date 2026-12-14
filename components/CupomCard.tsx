import { Zap } from "lucide-react";
import type { Cupom } from "@/lib/types";
import { cupomExpirado } from "@/lib/coupons-repo";
import BotaoNomeCupom from "./BotaoNomeCupom";
import BotaoCompartilharCupom from "./BotaoCompartilharCupom";
import TermosCupom from "./TermosCupom";
import AvisoCupomVencendo from "./AvisoCupomVencendo";
import ContagemCupomRelampago from "./ContagemCupomRelampago";
import LogoLojaCupom from "./LogoLojaCupom";
import { formatarDataPublicacao } from "@/lib/datas";

function formatarValidade(valor: string) {
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return valor;

  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

export default function CupomCard({ cupom }: { cupom: Cupom }) {
  const expirado = cupomExpirado(cupom);
  const relampago = Boolean(cupom.relampago && !expirado);
  const beneficio =
    cupom.valorCupom?.trim() ||
    (cupom.descontoPercentual != null ? `${cupom.descontoPercentual}% OFF` : "Consulte as condições");

  return (
    <div className="animar-entrada coupon-voucher-entrance">
      <article
        className={`coupon-voucher coupon-voucher-ticket ${relampago ? "coupon-voucher-flash" : "coupon-voucher-regular"} ${
          expirado ? "coupon-voucher-expired" : ""
        }`}
      >
        <header className="coupon-voucher-head">
          <p className="coupon-ticket-title">CUPOM LIBERADO!</p>
          <div className="coupon-ticket">
            <div className="coupon-ticket-brand">
              <LogoLojaCupom loja={cupom.loja} />
              <span className="coupon-ticket-store" title={cupom.loja}>{cupom.loja}</span>
            </div>
            <div className="coupon-ticket-discount">
              {cupom.descontoPercentual != null ? (
                <>
                  <strong>{cupom.descontoPercentual}%</strong>
                  <span>OFF</span>
                </>
              ) : (
                <strong className="coupon-ticket-benefit">{beneficio}</strong>
              )}
            </div>
            {relampago && <span className="coupon-voucher-flash-label inline-flex items-center gap-1"><Zap aria-hidden="true" size={12} strokeWidth={1.9} className="shrink-0" /> RELÂMPAGO</span>}
          </div>
          <div className="coupon-ticket-code">
            {expirado ? (
              <p className="coupon-voucher-code font-display">
                <span className="coupon-voucher-prefix">CUPOM </span>
                <span className="coupon-voucher-name">{cupom.nomeCupom}</span>
              </p>
            ) : (
              <BotaoNomeCupom nomeCupom={cupom.nomeCupom} cor={cupom.corLoja} linkResgate={cupom.linkResgate} cupomId={cupom.id} />
            )}
            {expirado && <span className="coupon-voucher-expired-label">ESGOTADO</span>}
          </div>
        </header>

        <div className="coupon-voucher-perforation" aria-hidden="true" />

        <div className="coupon-voucher-content">
          <div>
            <p className="coupon-voucher-benefit-label">SEU DESCONTO</p>
            <p className="coupon-voucher-benefit">{beneficio}</p>
          </div>

          <div className="coupon-voucher-details">
            {cupom.validade ? (
              <p>{expirado ? "Expirou em " : "Válido até "}<strong>{formatarValidade(cupom.validade)}</strong></p>
            ) : (
              <p>Sem data de validade informada</p>
            )}
            {relampago && <ContagemCupomRelampago validade={cupom.validade} />}
            {!expirado && !relampago && <AvisoCupomVencendo validade={cupom.validade} />}
            {cupom.publicadoEm && (
              <p className="coupon-voucher-posted">CUPOM POSTADO EM: {formatarDataPublicacao(cupom.publicadoEm)}</p>
            )}
          </div>
        </div>

        <footer className="coupon-voucher-actions">
          <BotaoCompartilharCupom cupom={cupom} />
          <TermosCupom nomeCupom={cupom.nomeCupom} descricao={cupom.descricao} observacoes={cupom.observacoes} />
          {!expirado && cupom.linkProdutos && /^https?:\/\//i.test(cupom.linkProdutos.trim()) && (
            <a
              href={`/rc/${cupom.id}?d=produtos`}
              target="_blank"
              rel="noopener noreferrer nofollow sponsored"
              className="coupon-voucher-products sm:col-span-2"
            >
              Ver produtos com esse cupom
            </a>
          )}
        </footer>
      </article>
    </div>
  );
}
