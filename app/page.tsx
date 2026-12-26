import type { Metadata } from "next";
import Link from "next/link";
import { LIMITE_DESTAQUES_IMPERDIVEIS, destaqueImperdivelAtivo, ofertaEstaExpirada } from "@/lib/oferta-status";
import { NOME_MARCA, NOMES_ALTERNATIVOS, SAME_AS, URL_SITE } from "@/lib/seo-brand";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import OfertasGrid from "@/components/OfertasGrid";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import { obterOfertasPublicasCacheadas, obterCuponsPublicosParaBuscaCacheados } from "@/lib/public-data-cache";
import { cupomCorrespondeBuscaPublica } from "@/lib/busca-cupons";
import CupomCard from "@/components/CupomCard";
import Container from "@/components/Container";
import { LOJA_OUTROS, normalizarNomeLoja, ordenarLojas } from "@/lib/mock-data";
import { maioresDescontos } from "@/lib/maiores-descontos";

export const revalidate = 0;

export const metadata: Metadata = {
  title: "Achado do Alê — Promoções, cupons e achadinhos",
  description:
    "Achado do Alê reúne promoções, cupons e achadinhos de Mercado Livre, Amazon, Magalu, Shopee e outras lojas em um só lugar.",
  alternates: { canonical: "/" },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { busca?: string | string[] };
}) {
  const valorBusca = searchParams?.busca;
  const busca = (Array.isArray(valorBusca) ? valorBusca[0] : valorBusca ?? "").trim().slice(0, 120);
  const ofertas = await obterOfertasPublicasCacheadas();
  // Não consultar cupons sem uma pesquisa: preserva a velocidade normal da Home.
  const cuponsEncontrados = busca
    ? (await obterCuponsPublicosParaBuscaCacheados()).filter((cupom) =>
        cupomCorrespondeBuscaPublica(cupom, busca)
      )
    : [];
  const ofertasAtivas = ofertas.filter(
    (oferta) => oferta.status === "publicada" && !ofertaEstaExpirada(oferta)
  );
  const destaques = ofertasAtivas.filter(destaqueImperdivelAtivo).slice(0, LIMITE_DESTAQUES_IMPERDIVEIS);
  // Sobra para completar o carrossel mesmo quando os destaques também estão entre as mais recentes.
  const recentes = ofertasAtivas.slice(0, LIMITE_DESTAQUES_IMPERDIVEIS * 2);
  // Data no fuso de Brasília, para contar o que entrou "hoje" no site.
  const diaBrasilia = (data: string | number) =>
    new Date(data).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const hoje = diaBrasilia(Date.now());
  const contagemLojas = new Map<string, number>();
  for (const oferta of ofertasAtivas) {
    const loja = normalizarNomeLoja(oferta.loja);
    if (loja) contagemLojas.set(loja, (contagemLojas.get(loja) ?? 0) + 1);
  }
  const ofertasDeHoje = ofertasAtivas.filter(
    (oferta) => oferta.publicadoEm && diaBrasilia(oferta.publicadoEm) === hoje
  );
  // As 6 lojas com mais ofertas, exibidas em ordem alfabética.
  const lojasComMaisOfertas = Array.from(contagemLojas.keys())
    .filter((nome) => nome !== LOJA_OUTROS)
    .sort((a, b) => (contagemLojas.get(b) ?? 0) - (contagemLojas.get(a) ?? 0))
    .slice(0, 6);
  // A lista ao lado do carrossel não repete o que já está passando nele.
  const idsDestaques = new Set(destaques.map((oferta) => oferta.id));
  const noCarrossel = [
    ...destaques,
    ...recentes.filter((oferta) => !idsDestaques.has(oferta.id)),
  ].slice(0, LIMITE_DESTAQUES_IMPERDIVEIS);
  const descontosHoje = maioresDescontos(ofertasDeHoje, noCarrossel, 5);
  const descontosDeHoje = descontosHoje.length === 5;
  const resumo = {
    novasHoje: ofertasDeHoje.length,
    lojas: ordenarLojas(lojasComMaisOfertas).map((nome) => ({
      nome,
      total: contagemLojas.get(nome) ?? 0,
    })),
    descontos: descontosDeHoje ? descontosHoje : maioresDescontos(ofertasAtivas, noCarrossel, 5),
    descontosDeHoje,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${URL_SITE}/#organization`,
        name: NOME_MARCA,
        alternateName: NOMES_ALTERNATIVOS,
        url: `${URL_SITE}/`,
        logo: {
          "@type": "ImageObject",
          "@id": `${URL_SITE}/#logo`,
          url: `${URL_SITE}/icon.png`,
          contentUrl: `${URL_SITE}/icon.png`,
          caption: NOME_MARCA,
        },
        image: { "@id": `${URL_SITE}/#logo` },
        sameAs: SAME_AS,
      },
      {
        "@type": "WebSite",
        "@id": `${URL_SITE}/#website`,
        url: `${URL_SITE}/`,
        name: NOME_MARCA,
        alternateName: NOMES_ALTERNATIVOS,
        description:
          "Promoções, cupons e achadinhos selecionados para ajudar você a economizar.",
        publisher: { "@id": `${URL_SITE}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${URL_SITE}/?busca={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <main className="min-h-screen bg-bg pb-bottom-nav">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\u003c"),
        }}
      />
      <Header />
      {busca ? (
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
      ) : (
        <Hero destaques={destaques} recentes={recentes} resumo={resumo} />
      )}
      <section id="ofertas" className="scroll-mt-24">
        <OfertasGrid ofertas={ofertasAtivas} />
      </section>
      <Footer destacarInstagramProjeto />
      <BottomNav />
    </main>
  );
}
