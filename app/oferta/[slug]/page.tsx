import { Link2, ShoppingCart, Store, Tag, Truck, Wallet } from "lucide-react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { criarClientePublico } from "@/lib/supabase/public";
import { buscarOfertaPorSlug } from "@/lib/offers-repo";
import { BotaoCopiarCupom, BotaoCompartilhar } from "@/components/OfertaAcoes";
import Header from "@/components/Header";
import BottomNav from "@/components/BottomNav";
import Footer from "@/components/Footer";
import Container from "@/components/Container";
import ReportarOferta from "@/components/ReportarOferta";
import AvisoIA from "@/components/AvisoIA";
import OfertaCompraFixa from "@/components/OfertaCompraFixa";
import { ofertaEstaExpirada } from "@/lib/oferta-status";
import { obterBlackFridayAtiva } from "@/lib/black-friday-servidor";
import { ofertaEhBebidaAlcoolica } from "@/lib/bebida-alcoolica";
import { formatarDataPublicacao } from "@/lib/datas";
import {
  descricaoSocialDaOferta,
  imagensSociaisDaOferta,
  precoPrincipalDaOferta,
  precoPrincipalEhPix,
  tituloSocialDaOferta,
  urlCurtaDaOferta,
} from "@/lib/oferta-share";

const URL_SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://achadosdoale.com";

export const revalidate = 0;

async function buscar(slug: string) {
  const supabase = criarClientePublico();
  return buscarOfertaPorSlug(supabase, slug);
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const oferta = await buscar(params.slug);
  if (!oferta) return {};

  const descricao = descricaoSocialDaOferta(oferta);
  const tituloSocial = tituloSocialDaOferta(oferta);
  const expirada = ofertaEstaExpirada(oferta);
  const bebidaAlcoolica = ofertaEhBebidaAlcoolica(oferta);
  const url = `${URL_SITE}/oferta/${oferta.slug}`;
  const imagensCompartilhamento = imagensSociaisDaOferta(oferta);

  return {
    title: oferta.titulo,
    description: descricao,
    alternates: { canonical: url },
    robots: expirada
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      type: "website",
      title: tituloSocial,
      description: descricao,
      images: imagensCompartilhamento.map((url) => ({ url, alt: oferta.titulo })),
      url,
      siteName: "Achado do Alê",
      locale: "pt_BR",
    },
    twitter: {
      card: "summary_large_image",
      title: tituloSocial,
      description: descricao,
      images: imagensCompartilhamento,
    },
  };
}

function formatarPreco(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatarData(data: string) {
  const iso = data.slice(0, 10);
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : data;
}

export default async function PaginaOferta({
  params,
}: {
  params: { slug: string };
}) {
  const oferta = await buscar(params.slug);
  if (!oferta || !["publicada", "expirada"].includes(oferta.status)) notFound();
  const blackFridayAtiva = await obterBlackFridayAtiva();

  const expirada = ofertaEstaExpirada(oferta);
  const bebidaAlcoolica = ofertaEhBebidaAlcoolica(oferta);

  // Quando existe preço à vista no Pix, ele é o menor preço efetivo da oferta
  // e por isso é usado como referência para o percentual de desconto.
  const precoParaDesconto = oferta.precoPix ?? oferta.precoAtual;
  const desconto =
    precoParaDesconto != null &&
    oferta.precoAntigo &&
    oferta.precoAntigo > precoParaDesconto
      ? Math.round(
          ((oferta.precoAntigo - precoParaDesconto) / oferta.precoAntigo) * 100
        )
      : null;

  // Todos os cliques de saída passam pelo redirecionador para alimentar os relatórios.
  const linkFinal = `${URL_SITE}/r/${oferta.id}`;

  const caracteristicas = [
    ["Marca", oferta.marca],
    ["Modelo", oferta.modelo],
    ["Cor", oferta.cor],
    ["Tamanho", oferta.tamanho],
    ["Voltagem", oferta.voltagem],
    ["Capacidade", oferta.capacidade],
  ].filter((item): item is [string, string] => Boolean(item[1]?.trim()));

  const detalhesProduto = caracteristicas.length > 0 ? (
    <div className="rounded-xl2 bg-card p-4 ring-1 ring-line/5">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-text-muted">Detalhes do produto</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
        {caracteristicas.map(([rotulo, valor]) => (
          <div key={rotulo} className="min-w-0">
            <dt className="text-[10px] font-semibold uppercase tracking-wide text-text-muted/70">{rotulo}</dt>
            <dd className="mt-0.5 break-words text-sm font-semibold text-text">{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  ) : null;

  const precoEstruturado = oferta.precoPix ?? oferta.precoAtual;
  const imagemEstruturada = oferta.imagemPrincipal
    ? new URL(oferta.imagemPrincipal, URL_SITE).toString()
    : `${URL_SITE}/icon.png`;
  const produtoJsonLd = {
    "@type": "Product",
    name: oferta.titulo,
    image: [imagemEstruturada],
    description: `${oferta.titulo} em ${oferta.loja}. Confira preço, condições e disponibilidade.`,
    category: oferta.categoria,
    ...(oferta.marca
      ? { brand: { "@type": "Brand", name: oferta.marca } }
      : {}),
    ...(precoEstruturado != null
      ? {
          offers: {
            "@type": "Offer",
            url: `${URL_SITE}/oferta/${oferta.slug}`,
            priceCurrency: "BRL",
            price: precoEstruturado,
            availability: expirada
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
            ...(oferta.validadePromocao
              ? { priceValidUntil: oferta.validadePromocao }
              : {}),
            seller: {
              "@type": "Organization",
              name: oferta.loja,
            },
          },
        }
      : {}),
  };
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      produtoJsonLd,
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Início", item: `${URL_SITE}/` },
          { "@type": "ListItem", position: 2, name: oferta.categoria, item: `${URL_SITE}/categoria/${oferta.categoria.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}` },
          { "@type": "ListItem", position: 3, name: oferta.titulo, item: `${URL_SITE}/oferta/${oferta.slug}` },
        ],
      },
    ],
  };


  return (
    <main className="min-h-screen bg-bg pb-[calc(9.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Header />

      <Container className="px-3 py-4 sm:p-4">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-text-muted hover:text-gold"
        >
          ← Voltar para o início
        </Link>

        {expirada && (
          <div className="mb-5 rounded-xl2 border border-line/10 bg-line/5 p-4">
            <p className="font-display text-base font-bold text-text-muted">OFERTA ESGOTADA</p>
            <p className="mt-1 text-sm text-text-muted">O preço ou a disponibilidade podem ter mudado. A página continua disponível para consulta.</p>
          </div>
        )}

        <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
          {/* Imagem */}
          <div className="order-1 mx-auto w-full max-w-[500px] shrink-0 md:order-2">
            <a
              href={linkFinal}
              target="_blank"
              rel="noopener noreferrer nofollow sponsored"
              aria-label={`Comprar ${oferta.titulo} na loja ${oferta.loja}`}
              title={`Clique para comprar na ${oferta.loja}`}
              className="group block cursor-pointer rounded-xl2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
            <div className="relative aspect-square w-full overflow-hidden rounded-xl2 bg-white ring-1 ring-black/5 md:h-[500px] md:w-[500px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={oferta.imagemPrincipal || "/icon.png"}
                alt={oferta.titulo}
                className={`h-full w-full ${
                  oferta.imagemPrincipal
                    ? "object-contain"
                    : "object-contain p-16 opacity-70"
                } ${expirada ? "grayscale opacity-60" : ""}`}
              />
              {bebidaAlcoolica ? (
                <span className="absolute bottom-3 right-3 z-10 rounded-full border border-line/20 bg-[#4b1f24]/90 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white shadow-md backdrop-blur-sm">
                  18+ · Bebida alcoólica
                </span>
              ) : null}
              {!expirada && desconto ? (
                <span className="absolute right-3 top-3 z-10 rounded-full bg-gold px-3 py-1 text-sm font-bold text-on-gold shadow-md">
                  -{desconto}%
                </span>
              ) : null}
              {!expirada && blackFridayAtiva && oferta.ofertaBlack ? (
                <span
                  className={`absolute left-0 z-10 bg-black py-1.5 pl-4 pr-6 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#f6c843] shadow-lg ${desconto ? "top-14" : "top-3"}`}
                  style={{ clipPath: "polygon(0 0, 100% 0, 90% 50%, 100% 100%, 0 100%)" }}
                >
                  OFERTA BLACK
                </span>
              ) : null}
            </div>
            </a>
            {bebidaAlcoolica ? (
              <div
                role="note"
                aria-label="Aviso para maiores de 18 anos: bebida alcoólica"
                className="mt-3 overflow-hidden rounded-xl2 border border-amber-400/35 bg-gradient-to-br from-[#302719] to-[#211d19] p-4 text-white shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber-300/30 bg-amber-300/10 text-lg font-black text-amber-200"
                    aria-hidden="true"
                  >
                    18+
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-200/90">
                      Conteúdo exclusivo para adultos
                    </p>
                    <p className="mt-1 text-sm font-extrabold uppercase leading-snug tracking-wide text-white">
                      Venda e fornecimento proibidos para menores de 18 anos
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-white/75">
                      A comercialização ou entrega de bebidas alcoólicas a menores de idade é proibida por lei.
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
            {detalhesProduto ? <div className="mt-4 hidden md:block">{detalhesProduto}</div> : null}
            <div className="mt-4 hidden md:block">
            <AvisoIA />
            {!expirada && <ReportarOferta ofertaId={oferta.id} />}

            <a
              href="/grupo"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 block rounded-xl2 bg-trust/15 py-3 text-center text-sm font-medium text-trust"
            >
              Entrar no canal do WhatsApp
            </a>
            </div>
          </div>

          {/* Informações */}
          <div className="order-2 md:order-1 md:flex-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
              <Store aria-hidden="true" size={14} strokeWidth={1.9} className="shrink-0" /> {oferta.loja}
            </p>
            <h1 className="mt-1 break-words font-display text-[clamp(1.35rem,5.2vw,1.75rem)] font-bold leading-tight text-text">
              {oferta.titulo}
            </h1>

            <div className="mt-4">
              {oferta.precoAntigo && (
                <span className="block text-base text-text-muted line-through">
                  {formatarPreco(oferta.precoAntigo)}
                </span>
              )}

              {oferta.precoPix != null ? (
                <div className="mt-2 rounded-xl2 border border-trust/30 bg-trust/10 px-4 py-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-trust">
                    <Wallet aria-hidden="true" size={14} strokeWidth={1.9} className="shrink-0" /> Preço no Pix
                  </p>
                  <p
                    className={`mt-1 break-words font-display text-[clamp(1.65rem,7vw,2.25rem)] font-extrabold leading-tight ${
                      expirada ? "text-text-muted" : "text-trust"
                    }`}
                  >
                    {expirada ? "ESGOTADO · " : ""}{formatarPreco(oferta.precoPix)}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">Melhor preço à vista</p>
                </div>
              ) : oferta.precoAtual != null ? (
                <p
                  className={`mt-2 break-words font-display text-[clamp(1.55rem,6.5vw,1.9rem)] font-bold leading-tight ${
                    expirada ? "text-text-muted" : "text-gold"
                  }`}
                >
                  {expirada ? "ESGOTADO · " : ""}{formatarPreco(oferta.precoAtual)}
                </p>
              ) : (
                <p className="mt-2 text-base font-semibold text-text-muted">
                  Consulte o preço atualizado no site da loja
                </p>
              )}

              {oferta.precoPix != null && oferta.precoAtual != null && (
                <p className="mt-3 text-sm text-text-muted">
                  {oferta.ofereceParcelamento ? "Preço total parcelado" : "Preço atual"}: {" "}
                  <span className="font-semibold text-text">{formatarPreco(oferta.precoAtual)}</span>
                </p>
              )}

              {oferta.ofereceParcelamento && oferta.parcelas && oferta.valorParcela && (
                <p className="mt-2 text-sm text-text-muted">
                  {oferta.parcelas}x de {formatarPreco(oferta.valorParcela)}{" "}
                  <span
                    className={
                      oferta.parcelamentoSemJuros
                        ? "font-semibold text-trust"
                        : "font-semibold text-text-muted"
                    }
                  >
                    {oferta.parcelamentoSemJuros ? "sem juros" : "com juros"}
                  </span>
                </p>
              )}

              {oferta.precoObservacao && (
                <p className="mt-2 rounded-lg bg-line/[0.04] px-3 py-2 text-xs font-medium text-text-muted ring-1 ring-line/[0.05]">
                  ℹ️ {oferta.precoObservacao}
                </p>
              )}
            </div>

            {(oferta.freteGratis || oferta.freteCondicao) && (
              <div className="mt-3 rounded-xl2 border border-trust/20 bg-trust/10 p-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-trust">
                  <Truck aria-hidden="true" size={16} strokeWidth={1.9} className="shrink-0" /> {oferta.freteGratis ? "Frete grátis" : "Condição de frete"}
                </p>
                {oferta.freteCondicao && (
                  <p className="mt-1 text-sm leading-5 text-text-muted">
                    {oferta.freteCondicao}
                  </p>
                )}
              </div>
            )}

            {detalhesProduto ? <div className="mt-4 md:hidden">{detalhesProduto}</div> : null}

            {(oferta.cupom || oferta.cupomDescricao || oferta.linkCupom) && (
              <div className="mt-5 rounded-xl2 border border-gold/20 bg-gold/10 p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-gold">
                  <Tag aria-hidden="true" size={14} strokeWidth={1.9} className="shrink-0" /> Cupom desta oferta
                </p>

                {oferta.cupomDescricao && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text">
                    {oferta.cupomDescricao}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  {oferta.cupom && <BotaoCopiarCupom cupom={oferta.cupom} />}
                  {oferta.linkCupom && (
                    <a
                      href={`${linkFinal}?d=cupom`}
                      target="_blank"
                      rel="noopener noreferrer nofollow sponsored"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-on-gold hover:bg-gold-light"
                    >
                      <Link2 aria-hidden="true" size={16} strokeWidth={1.9} className="shrink-0" /> Abrir link do cupom
                    </a>
                  )}
                </div>

                {oferta.linkCupom && (
                  <p className="mt-2 break-all text-xs text-text-muted">
                    Link do cupom: {oferta.linkCupom}
                  </p>
                )}
              </div>
            )}

            {oferta.validadePromocao && (
              <p className="mt-3 text-xs text-text-muted">
                ⏳ Promoção válida até {formatarData(oferta.validadePromocao)}
              </p>
            )}

            <div className="mt-6 hidden gap-2 md:flex">
              <a
                href={linkFinal}
                target="_blank"
                rel="noopener noreferrer nofollow sponsored"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl2 bg-gold py-3 text-center font-semibold text-on-gold hover:bg-gold-light"
              >
                <ShoppingCart aria-hidden="true" size={18} strokeWidth={1.9} className="shrink-0" /> Acessar oferta
              </a>
              <BotaoCompartilhar
                titulo={oferta.titulo}
                loja={oferta.loja}
                precoAntigo={oferta.precoAntigo}
                preco={precoPrincipalDaOferta(oferta)}
                precoPix={precoPrincipalEhPix(oferta)}
                url={urlCurtaDaOferta(oferta.slug, oferta.atualizadoEm)}
              />
            </div>

            {oferta.textoPublicacao && (
              <div className="mt-5 whitespace-pre-wrap rounded-xl2 bg-card p-4 text-sm text-text-muted ring-1 ring-line/5">
                {oferta.textoPublicacao}
              </div>
            )}

            {oferta.publicadoEm && (
              <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.08em] text-text-muted/55">
                OFERTA POSTADA EM: {formatarDataPublicacao(oferta.publicadoEm)}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row md:hidden">
              <a
                href={linkFinal}
                target="_blank"
                rel="noopener noreferrer nofollow sponsored"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl2 bg-gold py-3 text-center font-semibold text-on-gold hover:bg-gold-light"
              >
                <ShoppingCart aria-hidden="true" size={18} strokeWidth={1.9} className="shrink-0" /> Acessar oferta
              </a>
              <BotaoCompartilhar
                titulo={oferta.titulo}
                loja={oferta.loja}
                precoAntigo={oferta.precoAntigo}
                preco={precoPrincipalDaOferta(oferta)}
                precoPix={precoPrincipalEhPix(oferta)}
                url={urlCurtaDaOferta(oferta.slug, oferta.atualizadoEm)}
              />
            </div>

            <div className="md:hidden">
            <AvisoIA className="mt-5" />
            {!expirada && <ReportarOferta ofertaId={oferta.id} />}

            <a
              href="/grupo"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 block rounded-xl2 bg-trust/15 py-3 text-center text-sm font-medium text-trust"
            >
              Entrar no canal do WhatsApp
            </a>
            </div>
          </div>
        </div>
      </Container>

      <OfertaCompraFixa
        href={linkFinal}
        expirada={expirada}
        preco={oferta.precoPix ?? oferta.precoAtual}
      />
      <Footer />
      <BottomNav />
    </main>
  );
}
