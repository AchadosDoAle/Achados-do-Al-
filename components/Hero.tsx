import Link from "next/link";
import Container from "./Container";
import DestaquesCarousel from "./DestaquesCarousel";
import LogoLojaCupom from "./LogoLojaCupom";
import type { Oferta } from "@/lib/types";
import type { OfertaComDesconto } from "@/lib/maiores-descontos";

type Resumo = {
  novasHoje: number;
  lojas: { nome: string; total: number }[];
  descontos: OfertaComDesconto[];
  descontosDeHoje: boolean;
};

function precoEmReais(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function nomeCurto(loja: string) {
  return loja.replace(/^Magalu - .*/, "Magalu");
}

function MaioresDescontos({ itens, deHoje }: { itens: OfertaComDesconto[]; deHoje: boolean }) {
  return (
    <section aria-labelledby="titulo-descontos" className="surface-panel flex min-w-0 flex-col rounded-2xl p-3 sm:p-5">
      <h2 id="titulo-descontos" className="text-sm font-semibold text-text">
        {deHoje ? "Maiores descontos de hoje" : "Maiores descontos"}
      </h2>
      <ul className="mt-2 flex flex-1 flex-col divide-y divide-line/[0.08]">
        {itens.map(({ oferta, preco, desconto }, indice) => (
          // No celular ficam só os 3 primeiros, para a lista de ofertas não descer demais.
          <li key={oferta.id} className={`min-h-0 flex-1 ${indice > 2 ? "hidden lg:block" : ""}`}>
            <Link href={`/oferta/${oferta.slug}`} className="group flex h-full min-w-0 items-center gap-3 py-2.5 lg:py-2">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1 ring-1 ring-line/[0.12]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={oferta.imagemPrincipal} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[13px] font-medium leading-snug text-text transition-colors group-hover:text-gold">
                  {oferta.titulo}
                </span>
                <span className="mt-1 flex min-w-0 items-baseline gap-1.5">
                  <span className="shrink-0 text-[15px] font-bold tabular-nums text-text">{precoEmReais(preco)}</span>
                  {oferta.precoPix != null ? <span className="shrink-0 text-[11px] font-semibold text-trust">no Pix</span> : null}
                  <span className="truncate text-[11px] text-text-muted">{nomeCurto(oferta.loja)}</span>
                </span>
              </span>
              <span className="shrink-0 text-sm font-bold tabular-nums text-trust">-{desconto}%</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Hero({
  destaques,
  recentes,
  resumo,
}: {
  destaques: Oferta[];
  recentes: Oferta[];
  resumo: Resumo;
}) {
  const temDescontos = resumo.descontos.length >= 3;

  return (
    <Container className="px-4 pb-3 pt-5 sm:pt-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="font-display text-xl font-bold leading-tight tracking-tight text-text sm:text-2xl">
          Promoções e cupons do dia
        </h1>
        {resumo.novasHoje > 0 ? (
          <p className="text-xs text-text-muted sm:pb-0.5 sm:text-sm">
            {resumo.novasHoje === 1
              ? "1 oferta publicada hoje"
              : `${resumo.novasHoje.toLocaleString("pt-BR")} ofertas publicadas hoje`}
          </p>
        ) : null}
      </div>

      <div className={`entrada-suave mt-4 grid min-w-0 gap-4 ${temDescontos ? "lg:grid-cols-[minmax(0,1fr)_348px]" : ""}`}>
        <DestaquesCarousel destaques={destaques} recentes={recentes} />
        {temDescontos ? <MaioresDescontos itens={resumo.descontos} deHoje={resumo.descontosDeHoje} /> : null}
      </div>

      {resumo.lojas.length > 0 ? (
        <nav
          aria-label="Ofertas por loja"
          className="entrada-suave mt-4 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ animationDelay: "80ms" }}
        >
          <ul className="flex min-w-max gap-2 lg:min-w-0">
            {resumo.lojas.map((loja) => (
              <li key={loja.nome} className="lg:min-w-0 lg:flex-1">
                <Link
                  href={`/?loja=${encodeURIComponent(loja.nome)}#ofertas`}
                  className="loja-atalho chip flex h-14 items-center gap-2.5 rounded-xl px-3"
                >
                  <span aria-hidden="true" className="shrink-0">
                    <LogoLojaCupom loja={nomeCurto(loja.nome)} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-text">
                      {nomeCurto(loja.nome)}
                    </span>
                    <span className="block whitespace-nowrap text-[11px] tabular-nums text-text-muted">
                      {loja.total === 1 ? "1 oferta" : `${loja.total.toLocaleString("pt-BR")} ofertas`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </Container>
  );
}
