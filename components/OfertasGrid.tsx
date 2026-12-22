"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Oferta } from "@/lib/types";
import {
  CATEGORIAS_ADMIN,
  CATEGORIA_OUTROS,
  LOJAS_AFILIADAS,
  normalizarNomeLoja,
  ordenarLojas,
} from "@/lib/mock-data";
import CategoryChips from "./CategoryChips";
import OfferCard from "./OfferCard";
import Container from "./Container";
import { percentualDesconto } from "@/lib/maiores-descontos";
import { normalizarBusca } from "@/lib/texto";

type Ordem = "padrao" | "menor-preco" | "maior-preco" | "maior-desconto" | "menor-desconto";

const ITENS_POR_PAGINA = 25; // 5 colunas x 5 linhas no desktop

function GradeComFiltro({ ofertas }: { ofertas: Oferta[] }) {
  const params = useSearchParams();
  const categoriaInicial = params.get("categoria") ?? "Todos";
  const [selecionada, setSelecionada] = useState(categoriaInicial);
  const lojaNaUrl = params.get("loja");
  const [lojaSelecionada, setLojaSelecionada] = useState(lojaNaUrl ?? "Todas");
  // Atalhos de loja do topo da home trocam só a URL: acompanha a mudança.
  useEffect(() => {
    if (lojaNaUrl) setLojaSelecionada(lojaNaUrl);
  }, [lojaNaUrl]);
  const [pagina, setPagina] = useState(1);
  const [soComCupom, setSoComCupom] = useState(false);
  const [soFreteGratis, setSoFreteGratis] = useState(false);
  const [soPix, setSoPix] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>("padrao");
  const topoRef = useRef<HTMLDivElement>(null);
  // A busca é lida direto da URL a cada renderização, para reagir
  // imediatamente quando alguém pesquisa pelo campo do cabeçalho.
  const busca = normalizarBusca(params.get("busca") ?? "");

  const lojasComOfertas = useMemo(() => {
    const lojasDasOfertas = ofertas.map((oferta) => normalizarNomeLoja(oferta.loja));

    return ["Todas", ...ordenarLojas([...LOJAS_AFILIADAS, ...lojasDasOfertas])];
  }, [ofertas]);

  const categoriasFiltro = useMemo(() => {
    const categoriasPadrao = CATEGORIAS_ADMIN.filter(
      (categoria) => categoria !== CATEGORIA_OUTROS
    );
    const categoriasPersonalizadas = Array.from(
      new Set(
        ofertas
          .map((oferta) => oferta.categoria?.trim())
          .filter(
            (categoria): categoria is string =>
              typeof categoria === "string" &&
              categoria.length > 0 &&
              !categoriasPadrao.includes(categoria) &&
              categoria !== CATEGORIA_OUTROS
          )
      )
    ).sort((a, b) => a.localeCompare(b, "pt-BR"));

    return ["Todos", ...categoriasPadrao, ...categoriasPersonalizadas];
  }, [ofertas]);

  const contagensCategorias = useMemo(() => {
    return ofertas.reduce<Record<string, number>>((acc, oferta) => {
      const categoria = oferta.categoria?.trim();
      if (categoria) acc[categoria] = (acc[categoria] ?? 0) + 1;
      return acc;
    }, {});
  }, [ofertas]);

  const ofertasFiltradas = useMemo(() => {
    let resultado = ofertas;

    if (selecionada !== "Todos") {
      resultado = resultado.filter((o) => o.categoria === selecionada);
    }

    if (lojaSelecionada !== "Todas") {
      resultado = resultado.filter(
        (o) => normalizarNomeLoja(o.loja) === lojaSelecionada
      );
    }

    if (busca) {
      resultado = resultado.filter((o) =>
        normalizarBusca([o.titulo, o.loja, o.cupom ?? "", o.categoria, o.marca ?? "", o.modelo ?? ""].join(" ")).includes(busca)
      );
    }
    if (soComCupom) resultado = resultado.filter((o) => Boolean(o.cupom));
    if (soFreteGratis) resultado = resultado.filter((o) => Boolean(o.freteGratis));
    if (soPix) resultado = resultado.filter((o) => o.precoPix != null);

    if (ordem !== "padrao") {
      // O menor valor efetivamente anunciado (Pix ou preço atual) é usado na ordenação.
      const precoOferta = (o: Oferta) => {
        const valores = [o.precoPix, o.precoAtual].filter(
          (valor): valor is number => typeof valor === "number" && Number.isFinite(valor) && valor >= 0
        );
        return valores.length ? Math.min(...valores) : null;
      };
      const valorOferta = ordem.endsWith("desconto") ? percentualDesconto : precoOferta;
      const crescente = ordem.startsWith("menor");
      // Ofertas sem preço (ou sem desconto) ficam sempre no fim.
      resultado = [...resultado].sort((a, b) => {
        const valorA = valorOferta(a);
        const valorB = valorOferta(b);
        if (valorA === null) return valorB === null ? 0 : 1;
        if (valorB === null) return -1;
        return crescente ? valorA - valorB : valorB - valorA;
      });
    }

    return resultado;
  }, [ofertas, selecionada, lojaSelecionada, busca, soComCupom, soFreteGratis, soPix, ordem]);

  // Sempre que o filtro muda, volta pra primeira página.
  useEffect(() => {
    setPagina(1);
  }, [selecionada, lojaSelecionada, busca, soComCupom, soFreteGratis, soPix, ordem]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(ofertasFiltradas.length / ITENS_POR_PAGINA)
  );
  const paginaSegura = Math.min(pagina, totalPaginas);
  const ofertasDaPagina = ofertasFiltradas.slice(
    (paginaSegura - 1) * ITENS_POR_PAGINA,
    paginaSegura * ITENS_POR_PAGINA
  );

  function irParaPagina(novaPagina: number) {
    setPagina(novaPagina);
    topoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <Container className="px-4 py-3">
        <div className="surface-panel flex flex-col gap-3 rounded-2xl p-3 md:flex-row md:items-center md:justify-between">
          <CategoryChips
            categorias={categoriasFiltro}
            selecionada={selecionada}
            onSelecionar={setSelecionada}
            contagens={contagensCategorias}
          />

          <div className="flex min-w-0 items-center gap-2">
            <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-text-muted md:flex-none">
              <span className="sr-only">Loja</span>
              <select
                value={lojaSelecionada}
                onChange={(e) => setLojaSelecionada(e.target.value)}
                className="chip h-9 min-w-0 flex-1 cursor-pointer rounded-full px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-gold/40 md:max-w-56"
              >
                {lojasComOfertas.map((loja) => (
                  <option key={loja} value={loja}>
                    {loja === "Todas" ? "Todas as lojas" : loja}
                  </option>
                ))}
              </select>
            </label>

            {(selecionada !== "Todos" || lojaSelecionada !== "Todas") && (
              <button
                type="button"
                onClick={() => {
                  setSelecionada("Todos");
                  setLojaSelecionada("Todas");
                }}
                className="shrink-0 rounded-full px-3 py-2 text-xs font-semibold text-text-muted underline-offset-4 hover:text-text hover:underline"
              >
                Limpar
              </button>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { rotulo: "Com cupom", ativo: soComCupom, setter: setSoComCupom },
            { rotulo: "Frete grátis", ativo: soFreteGratis, setter: setSoFreteGratis },
            { rotulo: "Preço no Pix", ativo: soPix, setter: setSoPix },
          ].map(({ rotulo, ativo, setter }) => (
            <button key={rotulo} type="button" onClick={() => setter(!ativo)} aria-pressed={ativo} data-ativo={ativo}
              className="chip inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium">
              {ativo ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
              ) : null}
              {rotulo}
            </button>
          ))}
          <label className="relative inline-flex items-center">
            <span className="sr-only">Ordenar ofertas por preço ou desconto</span>
            <select
              value={ordem}
              onChange={(e) => setOrdem(e.target.value as Ordem)}
              aria-label="Ordenar ofertas por preço ou desconto"
              data-ativo={ordem !== "padrao"}
              className="chip h-8 cursor-pointer appearance-none rounded-full pl-3 pr-8 text-xs font-medium outline-none"
            >
              <option value="padrao">Ordenar: padrão</option>
              <option value="menor-preco">Preço: menor primeiro</option>
              <option value="maior-preco">Preço: maior primeiro</option>
              <option value="maior-desconto">Desconto: maior primeiro</option>
              <option value="menor-desconto">Desconto: menor primeiro</option>
            </select>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-3 text-text-muted"><path d="m6 9 6 6 6-6" /></svg>
          </label>
        </div>
      </Container>

      <Container className="px-4">
        <div ref={topoRef} className="scroll-mt-24" />
        <div className="mb-4 mt-5 flex items-end justify-between gap-3">
          <h2 className="font-display text-xl font-bold tracking-tight text-text sm:text-2xl">
            {busca ? `Resultados para “${params.get("busca")}”` : "Ofertas recentes"}
          </h2>
          {ofertasFiltradas.length > 0 ? (
            <span className="shrink-0 pb-1 text-xs text-text-muted sm:text-sm">
              {ofertasFiltradas.length === 1 ? "1 oferta" : `${ofertasFiltradas.length.toLocaleString("pt-BR")} ofertas`}
            </span>
          ) : null}
        </div>
        {ofertasFiltradas.length === 0 ? (
          <p className="text-sm text-text-muted">
            {ofertas.length === 0
              ? "Nenhuma oferta publicada ainda. Volte em breve!"
              : busca
              ? "Nenhuma oferta encontrada para essa busca."
              : "Nenhuma oferta com esse filtro por enquanto."}
          </p>
        ) : (
          <>
            <div className="grid min-w-0 grid-cols-2 gap-2.5 min-[420px]:gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {ofertasDaPagina.map((oferta, indice) => (
                <OfferCard key={oferta.id} oferta={oferta} atraso={indice} />
              ))}
            </div>

            {totalPaginas > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  onClick={() => irParaPagina(paginaSegura - 1)}
                  disabled={paginaSegura === 1}
                  className="chip rounded-full px-4 py-2 text-sm font-medium disabled:pointer-events-none disabled:opacity-40"
                >
                  ← Anterior
                </button>
                <span className="text-sm text-text-muted">
                  Página {paginaSegura} de {totalPaginas}
                </span>
                <button
                  onClick={() => irParaPagina(paginaSegura + 1)}
                  disabled={paginaSegura === totalPaginas}
                  className="chip rounded-full px-4 py-2 text-sm font-medium disabled:pointer-events-none disabled:opacity-40"
                >
                  Próxima →
                </button>
              </div>
            )}
          </>
        )}
      </Container>
    </>
  );
}

export default function OfertasGrid({ ofertas }: { ofertas: Oferta[] }) {
  return (
    <Suspense fallback={null}>
      <GradeComFiltro ofertas={ofertas} />
    </Suspense>
  );
}
