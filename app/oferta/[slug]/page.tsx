import { ChevronLeft, Ticket } from "lucide-react";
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
import EtiquetaPreco from "@/components/EtiquetaPreco";
import AvisoIA from "@/components/AvisoIA";
import ConviteCanal from "@/components/ConviteCanal";
import ConviteInstagram from "@/components/ConviteInstagram";
import OfertaCompraFixa from "@/components/OfertaCompraFixa";
import LinkLoja from "@/components/LinkLoja";
import AvisoPublicidadeML from "@/components/AvisoPublicidadeML";
import { linkDiretoMercadoLivre } from "@/lib/mercado-livre";
import { ofertaEstaExpirada } from "@/lib/oferta-status";
import { obterBlackFridayAtiva } from "@/lib/black-friday-servidor";
import { ofertaEhBebidaAlcoolica } from "@/lib/bebida-alcoolica";
import { formatarDataPublicacao } from "@/lib/datas";
import { ROTULO_RESGATE_SHOPEE, resgateShopeeAtivo } from "@/lib/cupom-shopee";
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
  const resgateShopee = resgateShopeeAtivo(oferta);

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

  // Os cliques de saída passam pelo redirecionador para alimentar os relatórios.
  // Links do Mercado Livre abrem direto, e o clique é contado à parte (LinkLoja).
  const linkFinal = `/r/${oferta.id}`;
  const diretoML = linkDiretoMercadoLivre(oferta.linkProduto);
  const diretoCupomML = linkDiretoMercadoLivre(oferta.linkCupom);

  const caracteristicas = [
    ["Marca", oferta.marca],
    ["Modelo", oferta.modelo],
    ["Cor", oferta.cor],
    ["Tamanho", oferta.tamanho],
    ["Voltagem", oferta.voltagem],
    ["Capacidade", oferta.capacidade],
  ].filter((item): item is [string, string] => Boolean(item[1]?.trim()));

  const detalhes: [string, string][] = [
    ...(oferta.freteGratis || oferta.freteCondicao
      ? [["Frete", [oferta.freteGratis ? "Grátis" : "", oferta.freteCondicao ?? ""].filter(Boolean).join(". ")] as [string, string]]
      : []),
    ...(oferta.validadePromocao ? [["Validade", `Até ${formatarData(oferta.validadePromocao)}`] as [string, string]] : []),
    ...caracteristicas,
    ...(oferta.publicadoEm ? [["Publicada em", formatarDataPublicacao(oferta.publicadoEm)] as [string, string]] : []),
  ];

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
    <main className="min-h-screen bg-bg pb-[calc(11rem+env(safe-area-inset-bottom))] md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Header />

      <Container className="px-4 pb-10 pt-3 md:px-5 md:pt-5">
        <Link
          href="/"
          prefetch={false}
          className="inline-flex min-h-11 items-center gap-1 text-[15px] text-text-muted hover:text-text"
        >
          <ChevronLeft aria-hidden="true" size={18} strokeWidth={1.9} /> Voltar para o início
        </Link>

        {expirada && (
          <div className="mb-5 mt-1 rounded-xl border border-line/15 p-4">
            <p className="text-lg font-bold text-text">Oferta esgotada</p>
            <p className="mt-1 text-[15px] text-text-muted">O preço ou a disponibilidade podem ter mudado. A página continua disponível para consulta.</p>
          </div>
        )}

        <div className="mt-2 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:gap-12">
          <div className="min-w-0">
            <LinkLoja
              rota={linkFinal}
              direto={diretoML}
              aria-label={`Comprar ${oferta.titulo} na loja ${oferta.loja}`}
              className="relative block aspect-square w-full overflow-hidden rounded-xl bg-white"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={oferta.imagemPrincipal || "/icon.png"}
                alt={oferta.titulo}
                className={`h-full w-full object-contain ${oferta.imagemPrincipal ? "p-3 md:p-6" : "p-16 opacity-70"} ${expirada ? "opacity-60 grayscale" : ""}`}
              />
              {bebidaAlcoolica ? (
                <span className="absolute bottom-3 right-3 rounded-md bg-[#4b1f24] px-2.5 py-1.5 text-xs font-bold leading-none text-white">
                  18+ Bebida alcoólica
                </span>
              ) : null}
              {!expirada && blackFridayAtiva && oferta.ofertaBlack ? (
                <span
                  className="absolute left-0 top-3 bg-black py-2 pl-4 pr-7 text-sm font-extrabold leading-none text-[#f6c843]"
                  style={{ clipPath: "polygon(0 0, 100% 0, 90% 50%, 100% 100%, 0 100%)" }}
                >
                  Oferta Black
                </span>
              ) : null}
            </LinkLoja>
            {bebidaAlcoolica ? (
              <div
                role="note"
                aria-label="Aviso para maiores de 18 anos: bebida alcoólica"
                className="mt-3 flex items-start gap-3 rounded-xl bg-[#302719] p-4 text-white"
              >
                <span className="numero-estreito text-3xl leading-none text-amber-200" aria-hidden="true">18+</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold leading-snug">Venda e fornecimento proibidos para menores de 18 anos</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/80">
                    A comercialização ou entrega de bebidas alcoólicas a menores de idade é proibida por lei.
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="min-w-0">
            <p className="text-base text-text-muted">{oferta.loja}</p>
            <h1 className="mt-1.5 break-words text-[clamp(1.4rem,5.4vw,2rem)] font-bold leading-[1.15] text-text">
              {oferta.titulo}
            </h1>

            {oferta.precoAntigo ? (
              <p className="mt-4 text-base text-text-muted">
                De <s>{formatarPreco(oferta.precoAntigo)}</s>
                {desconto && !expirada ? `, ${desconto}% a menos` : ""}
              </p>
            ) : null}
            {precoParaDesconto != null ? (
              // No computador a etiqueta avança sobre a borda da foto.
              <EtiquetaPreco
                valor={precoParaDesconto}
                pix={oferta.precoPix != null}
                esgotada={expirada}
                className={`relative md:-ml-[96px] md:max-w-none ${oferta.precoAntigo ? "mt-2" : "mt-5"}`}
              />
            ) : (
              <p className="mt-4 text-lg font-bold text-text">Consulte o preço atualizado no site da loja</p>
            )}

            {oferta.precoPix != null && oferta.precoAtual != null ? (
              <p className="mt-3 text-base text-text">
                {oferta.ofereceParcelamento ? "Ou" : "Sem Pix:"} {formatarPreco(oferta.precoAtual)}
                {oferta.ofereceParcelamento ? " parcelado" : ""}
              </p>
            ) : null}
            {oferta.ofereceParcelamento && oferta.parcelas && oferta.valorParcela ? (
              <p className="mt-1.5 text-base text-text">
                {oferta.parcelas}x de {formatarPreco(oferta.valorParcela)}{" "}
                <b className={oferta.parcelamentoSemJuros ? "font-bold text-trust" : "font-bold text-text-muted"}>
                  {oferta.parcelamentoSemJuros ? "sem juros" : "com juros"}
                </b>
              </p>
            ) : null}
            {oferta.precoObservacao ? (
              <p className="mt-2 text-[15px] text-text-muted">{oferta.precoObservacao}</p>
            ) : null}

            {(oferta.cupom || oferta.cupomDescricao || oferta.linkCupom) && (
              <div className="mt-5 rounded-[10px] border-[1.5px] border-dashed border-gold px-4 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-text-muted">{oferta.cupom ? "Use este cupom no carrinho" : resgateShopee ? "Ative o cupom antes de comprar" : "Cupom desta oferta"}</p>
                    {oferta.cupom ? <p className="break-words text-xl font-bold leading-snug text-text">{oferta.cupom}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {oferta.cupom && <BotaoCopiarCupom cupom={oferta.cupom} />}
                    {oferta.linkCupom && !resgateShopee && (
                      <LinkLoja
                        rota={`${linkFinal}?d=cupom`}
                        direto={diretoCupomML}
                        className="inline-flex min-h-11 items-center rounded-lg border border-gold px-4 text-[15px] font-bold text-gold hover:bg-gold/10"
                      >
                        {diretoCupomML ? "Abrir cupom no Mercado Livre" : "Abrir link do cupom"}
                      </LinkLoja>
                    )}
                  </div>
                </div>
                {resgateShopee && (
                  <a
                    href={`${linkFinal}?d=cupom`}
                    target="_blank"
                    rel="noopener noreferrer nofollow sponsored"
                    className="inline-flex min-h-11 items-center gap-2 text-base font-bold text-gold underline decoration-2 underline-offset-4 hover:no-underline"
                  >
                    <Ticket aria-hidden="true" size={18} strokeWidth={1.9} className="shrink-0" />
                    {ROTULO_RESGATE_SHOPEE}
                  </a>
                )}
                {oferta.cupomDescricao && (
                  <p className="mt-2 whitespace-pre-wrap text-[15px] leading-6 text-text">{oferta.cupomDescricao}</p>
                )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <LinkLoja
                rota={linkFinal}
                direto={diretoML}
                className="btn-modern inline-flex min-h-14 flex-[1_1_220px] items-center justify-center rounded-lg bg-gold px-6 text-lg font-bold text-on-gold hover:bg-gold-light"
              >
                {diretoML ? "Ver no Mercado Livre" : "Acessar oferta"}
              </LinkLoja>
              <BotaoCompartilhar
                titulo={oferta.titulo}
                loja={oferta.loja}
                precoAntigo={oferta.precoAntigo}
                preco={precoPrincipalDaOferta(oferta)}
                precoPix={precoPrincipalEhPix(oferta)}
                url={urlCurtaDaOferta(oferta.slug, oferta.atualizadoEm)}
                linkCupom={oferta.linkCupom}
              />
            </div>
            {diretoML || diretoCupomML ? <AvisoPublicidadeML className="mt-2.5" /> : null}

            {detalhes.length > 0 ? (
              <dl className="mt-6 divide-y divide-line/[0.12] border-y border-line/[0.12] text-[15px]">
                {detalhes.map(([rotulo, valor]) => (
                  <div key={rotulo} className="flex gap-4 py-3">
                    <dt className="w-28 shrink-0 text-text-muted">{rotulo}</dt>
                    <dd className="min-w-0 break-words text-text">{valor}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {oferta.textoPublicacao && (
              <p className="mt-5 max-w-[70ch] whitespace-pre-wrap text-[15px] leading-relaxed text-text-muted">{oferta.textoPublicacao}</p>
            )}

            <ConviteCanal expirada={expirada} />
            <ConviteInstagram origem="site-oferta" className="mt-3" />
            <AvisoIA className="mt-5" />
            {!expirada && <ReportarOferta ofertaId={oferta.id} />}
          </div>
        </div>
      </Container>

      <OfertaCompraFixa
        rota={linkFinal}
        direto={diretoML}
        expirada={expirada}
        preco={oferta.precoPix ?? oferta.precoAtual}
        pix={oferta.precoPix != null}
      />
      <Footer />
      <BottomNav />
    </main>
  );
}
