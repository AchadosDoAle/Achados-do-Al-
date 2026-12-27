import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import MarcaDeGeracao from "@/components/MarcaDeGeracao";
import Container from "@/components/Container";
import OfferCard from "@/components/OfferCard";
import { obterOfertasPublicasDaPagina } from "@/lib/public-data-cache";
import { CATEGORIAS_ADMIN, CATEGORIA_OUTROS } from "@/lib/mock-data";
import { slugificar } from "@/lib/texto";
import { ofertaEstaExpirada } from "@/lib/oferta-status";

export const revalidate = 60;

function categoriaPorSlug(slug: string) {
  return CATEGORIAS_ADMIN.filter((c) => c !== CATEGORIA_OUTROS).find((c) => slugificar(c) === slug);
}

export function generateStaticParams() {
  return CATEGORIAS_ADMIN.filter((c) => c !== CATEGORIA_OUTROS).map((categoria) => ({ slug: slugificar(categoria) }));
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const categoria = categoriaPorSlug(params.slug);
  if (!categoria) return {};
  return {
    title: `Promoções de ${categoria} | Achado do Alê`,
    description: `Ofertas, cupons e achadinhos de ${categoria} selecionados pelo Achado do Alê.`,
    alternates: { canonical: `/categoria/${params.slug}` },
  };
}

export default async function CategoriaPage({ params }: { params: { slug: string } }) {
  const categoria = categoriaPorSlug(params.slug);
  if (!categoria) notFound();
  const ofertas = (await obterOfertasPublicasDaPagina()).filter(
    (o) => o.categoria === categoria && o.status === "publicada" && !ofertaEstaExpirada(o)
  );
  return (
    <main className="min-h-screen bg-bg pb-bottom-nav">
      <MarcaDeGeracao />
      <Header />
      <Container className="px-4 pb-6 pt-5 md:px-5 md:pt-7">
        <h1 className="font-display text-[23px] font-bold leading-tight text-text md:text-[32px]">Promoções de {categoria}</h1>
        <p className="mt-1.5 text-base text-text-muted">Achadinhos e ofertas selecionados nesta categoria.</p>
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {ofertas.map((oferta) => <OfferCard key={oferta.id} oferta={oferta} />)}
        </div>
        {ofertas.length === 0 && <p className="mt-6 text-sm text-text-muted">Nenhuma oferta publicada nesta categoria agora.</p>}
      </Container>
      <Footer /><BottomNav />
    </main>
  );
}
