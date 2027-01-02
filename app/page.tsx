import type { Metadata } from "next";
import { LIMITE_DESTAQUES_IMPERDIVEIS, destaqueImperdivelAtivo, diaEmBrasilia, hojeEmBrasilia, ofertaEstaExpirada } from "@/lib/oferta-status";
import { NOME_MARCA, NOMES_ALTERNATIVOS, SAME_AS, URL_SITE } from "@/lib/seo-brand";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import OfertasGrid from "@/components/OfertasGrid";
import Container from "@/components/Container";
import ConviteInstagram from "@/components/ConviteInstagram";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import MarcaDeGeracao from "@/components/MarcaDeGeracao";
import { obterOfertasPublicasDaPagina } from "@/lib/public-data-cache";
import { LOJA_OUTROS, normalizarNomeLoja, ordenarLojas } from "@/lib/mock-data";
import { maioresDescontos } from "@/lib/maiores-descontos";

// A página fica pronta por até 1 minuto. Ela não pode ler searchParams: isso faria o site
// montá-la de novo a cada visita. A pesquisa (/?busca=...) é atendida por app/busca.
export const revalidate = 60;

export const metadata: Metadata = {
  // absolute: a pesquisa e a versão para robôs reaproveitam este título sem repetir a marca.
  title: { absolute: "Achado do Alê — Promoções, cupons e achadinhos" },
  description:
    "Achado do Alê reúne promoções, cupons e achadinhos de Mercado Livre, Amazon, Magalu, Shopee e outras lojas em um só lugar.",
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const ofertas = await obterOfertasPublicasDaPagina();
  const ofertasAtivas = ofertas.filter(
    (oferta) => oferta.status === "publicada" && !ofertaEstaExpirada(oferta)
  );
  const destaques = ofertasAtivas.filter(destaqueImperdivelAtivo).slice(0, LIMITE_DESTAQUES_IMPERDIVEIS);
  // Sobra para completar o carrossel mesmo quando os destaques também estão entre as mais recentes.
  const recentes = ofertasAtivas.slice(0, LIMITE_DESTAQUES_IMPERDIVEIS * 2);
  const hoje = hojeEmBrasilia();
  const contagemLojas = new Map<string, number>();
  for (const oferta of ofertasAtivas) {
    const loja = normalizarNomeLoja(oferta.loja);
    if (loja) contagemLojas.set(loja, (contagemLojas.get(loja) ?? 0) + 1);
  }
  const ofertasDeHoje = ofertasAtivas.filter(
    (oferta) => oferta.publicadoEm && diaEmBrasilia(oferta.publicadoEm) === hoje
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
      <MarcaDeGeracao />
      <Header />
      <Hero destaques={destaques} recentes={recentes} resumo={resumo} />
      <Container className="px-4 pt-3 md:px-5">
        <ConviteInstagram origem="site-inicio" />
      </Container>
      <section id="ofertas" className="scroll-mt-24">
        <OfertasGrid ofertas={ofertasAtivas} />
      </section>
      <Footer destacarInstagramProjeto />
      <BottomNav />
    </main>
  );
}
