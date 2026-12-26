import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import Container from "@/components/Container";
import BuscaOfertasEncerradas from "@/components/BuscaOfertasEncerradas";
import { obterOfertasEncerradasCacheadas } from "@/lib/public-data-cache";
import { ofertaEstaExpirada } from "@/lib/oferta-status";

export const revalidate = 0;

export const metadata: Metadata = {
  title: "Veja o que já perdeu! | Achado do Alê",
  description:
    "Promoções que já acabaram no Achado do Alê. Fique de olho: algumas ofertas podem voltar.",
  alternates: { canonical: "/perdeu" },
};

export default async function PerdeuPage() {
  const ofertas = await obterOfertasEncerradasCacheadas();
  const expiradas = ofertas.filter((oferta) => ofertaEstaExpirada(oferta));

  return (
    <main className="min-h-screen bg-bg pb-bottom-nav">
      <Header />
      <Container className="px-4 pb-6 pt-5 md:px-5 md:pt-7">
        <h1 className="font-display text-[23px] font-bold leading-tight text-text md:text-[32px]">
          Veja o que já perdeu!
        </h1>
        <p className="mt-2 max-w-[68ch] text-base leading-relaxed text-text-muted">
          Aqui ficam as promoções que já venceram ou esgotaram. É um ótimo jeito de saber o tipo de oferta que aparece por aqui, e algumas delas podem voltar.
        </p>
        <Link
          href="/#ofertas"
          className="btn-modern mt-5 inline-flex h-[50px] items-center rounded-lg bg-gold px-6 text-base font-bold text-on-gold hover:bg-gold-light"
        >
          Ver ofertas ativas agora
        </Link>

        <div className="mt-9 flex items-baseline justify-between gap-4">
          <h2 className="font-display text-[21px] font-bold leading-tight text-text md:text-[26px]">Promoções encerradas</h2>
          <span className="text-[15px] text-text-muted">
            {expiradas.length.toLocaleString("pt-BR")} {expiradas.length === 1 ? "oferta" : "ofertas"}
          </span>
        </div>

        <BuscaOfertasEncerradas ofertas={expiradas} />
      </Container>
      <Footer />
      <BottomNav />
    </main>
  );
}
