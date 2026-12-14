import Link from "next/link";
import Container from "./Container";
import DestaquesCarousel from "./DestaquesCarousel";
import type { Oferta } from "@/lib/types";

type Resumo = { novasHoje: number; lojas: { nome: string; total: number }[] };

export default function Hero({
  destaques,
  recentes,
  resumo,
}: {
  destaques: Oferta[];
  recentes: Oferta[];
  resumo?: Resumo;
}) {
  return (
    <section className="hero-surface relative overflow-hidden">
      <Container className="relative z-[1] grid min-w-0 gap-8 px-4 pb-8 pt-8 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-12 lg:pb-14 lg:pt-14">
        <div className="max-w-[36rem]">
          <p className="entrada-suave inline-flex items-center gap-2 text-sm text-text-muted">
            {resumo && resumo.novasHoje > 0 ? (
              <>
                <span aria-hidden="true" className="ponto-ao-vivo h-2 w-2 rounded-full bg-trust" />
                <span>
                  <strong className="font-semibold text-text">
                    {resumo.novasHoje === 1 ? "1 oferta nova" : `${resumo.novasHoje} ofertas novas`}
                  </strong>{" "}
                  publicadas hoje
                </span>
              </>
            ) : (
              <>Curadoria diária de promoções e cupons</>
            )}
          </p>

          <h1
            className="entrada-suave mt-4 font-display text-[2.15rem] font-bold leading-[1.08] tracking-tight text-text sm:text-5xl lg:text-[3rem] xl:text-[3.25rem]"
            style={{ animationDelay: "60ms" }}
          >
            Eu garimpo.{" "}
            <span className="highlight-word sm:block">Você economiza.</span>
          </h1>

          <p
            className="entrada-suave mt-4 max-w-lg text-base leading-relaxed text-text-muted md:text-[1.05rem]"
            style={{ animationDelay: "120ms" }}
          >
            Todo dia eu separo as promoções e os cupons que realmente valem a
            pena. Preço conferido, link direto para a loja e nada de enrolação.
          </p>

          <div
            className="entrada-suave mt-7 flex flex-wrap items-center gap-x-6 gap-y-3"
            style={{ animationDelay: "180ms" }}
          >
            <a
              href="#ofertas"
              className="btn-modern inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gold px-5 text-sm font-semibold text-on-gold hover:bg-gold-light"
            >
              Ver ofertas de hoje
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            </a>
            <Link
              href="/cupons"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-text hover:text-gold"
            >
              Ver cupons de desconto
              <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">→</span>
            </Link>
          </div>

          {resumo && resumo.lojas.length > 0 ? (
            <div
              className="entrada-suave mt-9 border-t border-line/10 pt-5"
              style={{ animationDelay: "240ms" }}
            >
              <p className="text-xs font-medium text-text-muted">Ir direto para a loja</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {resumo.lojas.map((loja) => (
                  <li key={loja.nome}>
                    <Link
                      href={`/?loja=${encodeURIComponent(loja.nome)}#ofertas`}
                      className="chip inline-flex h-9 items-center gap-2 rounded-full pl-3.5 pr-2 text-sm font-medium"
                    >
                      {loja.nome}
                      <span className="rounded-full bg-line/[0.07] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-text-muted">
                        {loja.total}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="entrada-suave min-w-0" style={{ animationDelay: "140ms" }}>
          <DestaquesCarousel destaques={destaques} recentes={recentes} />
        </div>
      </Container>
    </section>
  );
}
