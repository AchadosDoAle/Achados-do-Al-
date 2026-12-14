import Link from "next/link";
import Container from "./Container";
import DestaquesCarousel from "./DestaquesCarousel";
import type { Oferta } from "@/lib/types";

type Resumo = { ofertas: number; lojas: number; comCupom: number };

function Numero({ valor, rotulo }: { valor: number; rotulo: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-text-muted">{rotulo}</dt>
      <dd className="mt-0.5 font-display text-2xl font-bold tabular-nums leading-none text-text">
        {valor.toLocaleString("pt-BR")}
      </dd>
    </div>
  );
}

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
          <p className="entrada-suave inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-gold-light">
            <span aria-hidden="true" className="ponto-ao-vivo h-1.5 w-1.5 rounded-full bg-trust" />
            Atualizado ao longo do dia
          </p>

          <h1
            className="entrada-suave mt-4 font-display text-[2.15rem] font-bold leading-[1.08] tracking-tight text-text sm:text-5xl lg:text-[3rem] xl:text-[3.25rem]"
            style={{ animationDelay: "60ms" }}
          >
            Os melhores achados,{" "}
            <span className="highlight-word sm:block">sem garimpar.</span>
          </h1>

          <p
            className="entrada-suave mt-4 max-w-lg text-base leading-relaxed text-text-muted md:text-[1.05rem]"
            style={{ animationDelay: "120ms" }}
          >
            Promoções e cupons das principais lojas, conferidos e organizados
            para você comparar rápido e comprar com segurança.
          </p>

          <div
            className="entrada-suave mt-6 flex flex-col gap-2.5 min-[420px]:flex-row"
            style={{ animationDelay: "180ms" }}
          >
            <a
              href="#ofertas"
              className="btn-modern inline-flex h-11 items-center justify-center gap-2 rounded-full bg-gold px-5 text-sm font-semibold text-on-gold hover:bg-gold-light"
            >
              Ver ofertas
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M6 13l6 6 6-6" />
              </svg>
            </a>
            <Link
              href="/cupons"
              className="btn-modern inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/15 px-5 text-sm font-semibold text-text hover:border-line/30 hover:bg-line/[0.04]"
            >
              Explorar cupons
            </Link>
          </div>

          {resumo && resumo.ofertas > 0 ? (
            <dl
              className="entrada-suave mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-line/10 pt-5"
              style={{ animationDelay: "240ms" }}
            >
              <Numero valor={resumo.ofertas} rotulo="Ofertas ativas" />
              <Numero valor={resumo.lojas} rotulo="Lojas" />
              <Numero valor={resumo.comCupom} rotulo="Com cupom" />
            </dl>
          ) : null}
        </div>

        <div className="entrada-suave min-w-0" style={{ animationDelay: "140ms" }}>
          <DestaquesCarousel destaques={destaques} recentes={recentes} />
        </div>
      </Container>
    </section>
  );
}
