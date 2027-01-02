import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ShoppingBag, Smartphone, Ticket } from "lucide-react";
import InstagramIcon from "@/components/InstagramIcon";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { normalizarOrigem } from "@/lib/convites";
import { INSTAGRAM_USUARIO } from "@/lib/seo-brand";
import { ofertaEhBebidaAlcoolica } from "@/lib/bebida-alcoolica";
import { ofertaEstaExpirada } from "@/lib/oferta-status";
import { obterOfertasPublicasCacheadas } from "@/lib/public-data-cache";
import type { Oferta } from "@/lib/types";

export const revalidate = 0;

export const metadata: Metadata = {
  title: "Canal, aplicativo e ofertas do dia",
  description: "Entre no canal do WhatsApp, baixe o aplicativo e veja as ofertas do Achado do Alê.",
  robots: { index: false, follow: true },
};

const QUANTIDADE_OFERTAS = 4;

async function ofertasRecentes(): Promise<Oferta[]> {
  try {
    return (await obterOfertasPublicasCacheadas())
      .filter(
        (oferta) =>
          oferta.status === "publicada" &&
          !ofertaEstaExpirada(oferta) &&
          oferta.imagemPrincipal &&
          !ofertaEhBebidaAlcoolica(oferta)
      )
      .slice(0, QUANTIDADE_OFERTAS);
  } catch {
    // Sem as ofertas, os botões do canal e do app continuam no ar.
    return [];
  }
}

const LINHA =
  "flex min-h-[60px] items-center gap-3 rounded-[10px] px-4 py-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

/**
 * Página única para a bio das redes. /bio vale para o Instagram; para as outras,
 * use /bio/tiktok, /bio/facebook etc., e a origem segue nos botões.
 */
export default async function BioPage({ params }: { params: { origem?: string[] } }) {
  const origem = normalizarOrigem(params.origem?.[0]) ?? "instagram";
  const ofertas = await ofertasRecentes();

  return (
    <main className="min-h-screen bg-bg px-4 pb-16 pt-8">
      <div className="mx-auto w-full max-w-md">
        <header className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.png" alt="" width={80} height={80} className="mx-auto h-20 w-20 rounded-3xl object-cover ring-1 ring-line/10" />
          <h1 className="mt-3 font-display text-2xl font-bold leading-tight text-text">Achado do Alê</h1>
          <p className="mt-1 text-sm text-text-muted">Promoções e cupons escolhidos todos os dias</p>
        </header>

        <nav aria-label="Links do Achado do Alê" className="mt-6 flex flex-col gap-3">
          <a href={`/grupo/${origem}`} className={`${LINHA} bg-trust text-bg`}>
            <WhatsAppIcon className="h-7 w-7 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold leading-snug">Entrar no canal do WhatsApp</span>
              <span className="block text-xs">Grátis. Ninguém vê o seu número.</span>
            </span>
            <ChevronRight aria-hidden="true" size={20} className="shrink-0" />
          </a>
          <a href={`/baixar/${origem}`} className={`${LINHA} bg-card text-text ring-1 ring-line/10 hover:ring-gold/40`}>
            <Smartphone aria-hidden="true" size={24} strokeWidth={1.8} className="shrink-0 text-gold" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold leading-snug">Baixar o aplicativo</span>
              <span className="block text-xs text-text-muted">Para Android. iPhone em breve.</span>
            </span>
            <ChevronRight aria-hidden="true" size={20} className="shrink-0 text-text-muted" />
          </a>
          <a href={origem === "instagram" ? "/instagram/bio" : `/instagram/${origem}`} className={`${LINHA} bg-card text-text ring-1 ring-line/10 hover:ring-gold/40`}>
            <InstagramIcon className="h-6 w-6 shrink-0 text-gold" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold leading-snug">Siga no Instagram</span>
              <span className="block text-xs text-text-muted">@{INSTAGRAM_USUARIO}</span>
            </span>
            <ChevronRight aria-hidden="true" size={20} className="shrink-0 text-text-muted" />
          </a>
          <Link href="/cupons" prefetch={false} className={`${LINHA} bg-card text-text ring-1 ring-line/10 hover:ring-gold/40`}>
            <Ticket aria-hidden="true" size={24} strokeWidth={1.8} className="shrink-0 text-gold" />
            <span className="min-w-0 flex-1 text-sm font-bold">Ver cupons de desconto</span>
            <ChevronRight aria-hidden="true" size={20} className="shrink-0 text-text-muted" />
          </Link>
          <Link href="/" prefetch={false} className={`${LINHA} bg-card text-text ring-1 ring-line/10 hover:ring-gold/40`}>
            <ShoppingBag aria-hidden="true" size={24} strokeWidth={1.8} className="shrink-0 text-gold" />
            <span className="min-w-0 flex-1 text-sm font-bold">Ver todas as ofertas</span>
            <ChevronRight aria-hidden="true" size={20} className="shrink-0 text-text-muted" />
          </Link>
        </nav>

        {ofertas.length > 0 && (
          <section aria-labelledby="titulo-bio-ofertas" className="mt-8">
            <h2 id="titulo-bio-ofertas" className="font-display text-lg font-bold text-text">Acabaram de sair</h2>
            <ul className="mt-3 grid grid-cols-2 gap-3">
              {ofertas.map((oferta) => {
                const preco = oferta.precoPix ?? oferta.precoAtual;
                return (
                  <li key={oferta.id}>
                    <Link href={`/oferta/${oferta.slug}`} prefetch={false} className="flex h-full flex-col overflow-hidden rounded-[10px] bg-card ring-1 ring-line/10 hover:ring-gold/40">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={oferta.imagemPrincipal} alt="" loading="lazy" decoding="async" className="aspect-square w-full bg-white object-contain p-2" />
                      <span className="flex flex-1 flex-col p-3">
                        <span className="line-clamp-2 text-[13px] font-medium leading-snug text-text">{oferta.titulo}</span>
                        <span className="mt-auto pt-1.5 text-base font-bold tabular-nums text-text">
                          {preco == null
                            ? "Ver preço"
                            : preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          {preco != null && oferta.precoPix != null ? (
                            <span className="ml-1 text-[11px] font-semibold text-trust">no Pix</span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <p className="mt-8 text-center text-xs leading-relaxed text-text-muted">
          Alguns links são de afiliado e podem gerar comissão, sem custo extra para você.{" "}
          <Link href="/afiliados" className="underline underline-offset-2">Saiba mais</Link>
        </p>
      </div>
    </main>
  );
}
