import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Header from "@/components/Header";
import OfertasGrid from "@/components/OfertasGrid";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import CupomCard from "@/components/CupomCard";
import Container from "@/components/Container";
import { ofertaEstaExpirada } from "@/lib/oferta-status";
import { cupomCorrespondeBuscaPublica } from "@/lib/busca-cupons";
import { obterCuponsPublicosParaBuscaCacheados, obterOfertasPublicasCacheadas } from "@/lib/public-data-cache";

export const metadata: Metadata = {
  // absolute: sem isto o layout repetiria a marca no fim do título.
  title: { absolute: "Achado do Alê — Promoções, cupons e achadinhos" },
  description:
    "Achado do Alê reúne promoções, cupons e achadinhos de Mercado Livre, Amazon, Magalu, Shopee e outras lojas em um só lugar.",
  alternates: { canonical: "/" },
};

/**
 * Resultado da pesquisa. O endereço que a pessoa vê continua sendo /?busca=...
 * (regra em next.config.mjs); fica separado para a página inicial poder ser guardada pronta.
 */
export default async function BuscaPage({
  searchParams,
}: {
  searchParams?: { busca?: string | string[] };
}) {
  const valorBusca = searchParams?.busca;
  const busca = (Array.isArray(valorBusca) ? valorBusca[0] : valorBusca ?? "").trim().slice(0, 120);
  if (!busca) redirect("/");

  const [ofertas, cupons] = await Promise.all([
    obterOfertasPublicasCacheadas(),
    obterCuponsPublicosParaBuscaCacheados(),
  ]);
  const ofertasAtivas = ofertas.filter(
    (oferta) => oferta.status === "publicada" && !ofertaEstaExpirada(oferta)
  );
  const cuponsEncontrados = cupons.filter((cupom) => cupomCorrespondeBuscaPublica(cupom, busca));

  return (
    <main className="min-h-screen bg-bg pb-bottom-nav">
      <Header />
      <Container className="px-4 pt-5 md:px-5 md:pt-7">
        <h1 className="font-display text-[23px] font-bold leading-tight text-text md:text-[32px]">
          Resultados para “{busca}”
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          Pesquisa em promoções, lojas e cupons de desconto.
        </p>
        <section aria-labelledby="titulo-cupons-busca" className="mt-6 mb-5">
          <h2 id="titulo-cupons-busca" className="mb-3 font-display text-lg font-bold text-text">
            Cupons encontrados ({cuponsEncontrados.length})
          </h2>
          {cuponsEncontrados.length ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cuponsEncontrados.slice(0, 30).map((cupom) => (
                  <CupomCard key={cupom.id} cupom={cupom} />
                ))}
              </div>
              {cuponsEncontrados.length > 30 && (
                <Link href={`/cupons?busca=${encodeURIComponent(busca)}`}
                  className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-gold px-5 text-[15px] font-bold text-on-gold">
                  Ver todos os {cuponsEncontrados.length} cupons encontrados
                </Link>
              )}
            </>
          ) : (
            <p className="text-sm text-text-muted">Nenhum cupom encontrado para esta busca.</p>
          )}
        </section>
      </Container>
      <section id="ofertas" className="scroll-mt-24">
        <OfertasGrid ofertas={ofertasAtivas} />
      </section>
      <Footer destacarInstagramProjeto />
      <BottomNav />
    </main>
  );
}
