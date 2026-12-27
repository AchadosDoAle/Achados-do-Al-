import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import Container from "@/components/Container";
import Link from "next/link";
import { CATEGORIAS_ADMIN, CATEGORIA_OUTROS } from "@/lib/mock-data";
import { slugificar } from "@/lib/texto";
import CategoryIcon from "@/components/CategoryIcon";

export default function CategoriasPage() {
  const categorias = CATEGORIAS_ADMIN.filter((c) => c !== CATEGORIA_OUTROS);

  return (
    <main className="min-h-screen bg-bg pb-bottom-nav">
      <Header />
      <Container className="px-4 pb-6 pt-5 md:px-5 md:pt-7">
        <h1 className="font-display text-[23px] font-bold leading-tight text-text md:text-[32px]">Categorias</h1>
        <p className="mt-1.5 text-base text-text-muted">Explore promoções por assunto.</p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {categorias.map((categoria) => (
            <Link
              key={categoria}
              href={`/categoria/${slugificar(categoria)}`}
              prefetch={false}
              className="category-page-card flex min-h-[60px] items-center gap-2.5 rounded-[10px] bg-card px-3 py-3 text-[15px] font-semibold md:gap-3 md:px-4 md:text-base text-text"
            >
              <span
                aria-hidden="true"
                className="category-page-card-emoji shrink-0 leading-none"
              >
                <CategoryIcon categoria={categoria} size={20} />
              </span>
              <span className="min-w-0 leading-tight">{categoria}</span>
            </Link>
          ))}
        </div>
      </Container>
      <Footer />
      <BottomNav />
    </main>
  );
}
