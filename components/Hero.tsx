import Link from "next/link";
import Container from "./Container";
import DestaquesCarousel from "./DestaquesCarousel";
import Preco from "./Preco";
import type { Oferta } from "@/lib/types";
import type { OfertaComDesconto } from "@/lib/maiores-descontos";

type Resumo = {
  novasHoje: number;
  lojas: { nome: string; total: number }[];
  descontos: OfertaComDesconto[];
  descontosDeHoje: boolean;
};

function nomeCurto(loja: string) {
  return loja.replace(/^Magalu - .*/, "Magalu");
}

function MaioresDescontos({ itens, deHoje }: { itens: OfertaComDesconto[]; deHoje: boolean }) {
  return (
    <section aria-labelledby="titulo-descontos" className="flex min-w-0 flex-col">
      <h2 id="titulo-descontos" className="font-display text-lg font-bold leading-tight text-text">
        {deHoje ? "Maiores descontos de hoje" : "Maiores descontos"}
      </h2>
      <ul className="mt-3 flex flex-1 flex-col divide-y divide-line/[0.12] border-y border-line/[0.12]">
        {itens.map(({ oferta, preco, desconto }, indice) => (
          // No celular ficam só os 3 primeiros, para a lista de ofertas não descer demais.
          <li key={oferta.id} className={`flex-1 ${indice > 2 ? "hidden lg:block" : ""}`}>
            <Link href={`/oferta/${oferta.slug}`} prefetch={false} className="group flex h-full min-w-0 items-center gap-3.5 py-2.5">
              <span className="numero-estreito w-[62px] shrink-0 text-[34px] leading-none text-text">
                <span className="sr-only">Desconto de </span>
                {desconto}
                <span className="text-[0.55em]">%</span>
              </span>
              <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={oferta.imagemPrincipal} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-medium leading-snug text-text transition-colors group-hover:text-gold">
                  {oferta.titulo}
                </span>
                <span className="mt-1.5 flex min-w-0 items-end gap-2 text-[13px] leading-none text-text-muted">
                  <Preco valor={preco} className="shrink-0 text-[22px] text-text" />
                  {oferta.precoPix != null ? <span className="shrink-0 font-bold text-trust">no Pix</span> : null}
                  <span className="truncate leading-tight">{nomeCurto(oferta.loja)}</span>
                </span>
              </span>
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
    <Container className="px-4 pb-3 pt-5 md:px-5 md:pt-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="font-display text-[23px] font-bold leading-tight text-text md:text-[32px]">
          Promoções e cupons do dia
        </h1>
        {resumo.novasHoje > 0 ? (
          <p className="text-[15px] text-text-muted">
            {resumo.novasHoje === 1
              ? "1 oferta publicada hoje"
              : `${resumo.novasHoje.toLocaleString("pt-BR")} ofertas publicadas hoje`}
          </p>
        ) : null}
      </div>

      <div className={`mt-5 grid min-w-0 gap-x-9 gap-y-8 md:mt-7 ${temDescontos ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,372px)]" : ""}`}>
        <DestaquesCarousel destaques={destaques} recentes={recentes} />
        {temDescontos ? <MaioresDescontos itens={resumo.descontos} deHoje={resumo.descontosDeHoje} /> : null}
      </div>

      {resumo.lojas.length > 0 ? (
        <nav
          aria-label="Ofertas por loja"
          className="mt-7 overflow-x-auto overscroll-x-contain border-y border-line/[0.12] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <ul className="flex min-w-max divide-x divide-line/[0.12] lg:min-w-0">
            {resumo.lojas.map((loja) => (
              <li key={loja.nome} className="group/loja lg:min-w-0 lg:flex-1">
                <Link
                  prefetch={false}
                  href={`/?loja=${encodeURIComponent(loja.nome)}#ofertas`}
                  className="block px-[18px] py-3.5 text-text hover:text-gold group-first/loja:pl-0"
                >
                  <span className="block truncate text-base font-bold leading-snug">{nomeCurto(loja.nome)}</span>
                  <span className="block whitespace-nowrap text-sm tabular-nums text-text-muted">
                    {loja.total === 1 ? "1 oferta" : `${loja.total.toLocaleString("pt-BR")} ofertas`}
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
