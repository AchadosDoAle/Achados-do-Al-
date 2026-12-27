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
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import CategoryChips from "./CategoryChips";
import OfferCard from "./OfferCard";
import Container from "./Container";
import { percentualDesconto } from "@/lib/maiores-descontos";
import { normalizarBusca } from "@/lib/texto";

type Ordem = "padrao" | "menor-preco" | "maior-preco" | "maior-desconto" | "menor-desconto";

const ITENS_POR_PAGINA = 25; // 5 colunas x 5 linhas no desktop

function Seletor({
  rotulo,
  valor,
  ativo,
  aoMudar,
  className = "",
  children,
}: {
  rotulo: string;
  valor: string;
  ativo: boolean;
  aoMudar: (valor: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`relative inline-flex min-w-0 items-center ${className}`}>
      <select
        aria-label={rotulo}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        data-ativo={ativo}
        className="chip h-11 w-full cursor-pointer appearance-none truncate rounded-lg pl-3.5 pr-10 text-[15px] font-semibold"
      >
        {children}
      </select>
      <ChevronDown aria-hidden="true" size={16} strokeWidth={2} className="pointer-events-none absolute right-3.5 text-text-muted" />
    </span>
  );
}

type Parametros = { get(nome: string): string | null };
const SEM_PARAMETROS: Parametros = { get: () => null };

function GradeComParametros({ ofertas }: { ofertas: Oferta[] }) {
  return <GradeComFiltro ofertas={ofertas} params={useSearchParams()} />;
}

function GradeComFiltro({ ofertas, params }: { ofertas: Oferta[]; params: Parametros }) {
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
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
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

  const quantidadeFiltros =
    [soComCupom, soFreteGratis, soPix].filter(Boolean).length + (lojaSelecionada !== "Todas" ? 1 : 0);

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
      <Container className="px-4 pt-7 md:px-5 md:pt-9">
        <div ref={topoRef} className="scroll-mt-32 md:scroll-mt-24" />
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[21px] font-bold leading-tight text-text md:text-[26px]">
            {busca ? `Resultados para “${params.get("busca")}”` : "Ofertas recentes"}
          </h2>
          {ofertasFiltradas.length > 0 ? (
            <span className="shrink-0 text-[15px] text-text-muted">
              {ofertasFiltradas.length === 1 ? "1 oferta" : `${ofertasFiltradas.length.toLocaleString("pt-BR")} ofertas`}
            </span>
          ) : null}
        </div>

        <div className="relative mb-6 mt-4 flex flex-wrap items-center gap-2 md:gap-x-3">
          <button
            type="button"
            aria-expanded={filtrosAbertos}
            aria-controls="filtros-ofertas"
            onClick={() => setFiltrosAbertos((aberto) => !aberto)}
            data-ativo={quantidadeFiltros > 0}
            className="chip inline-flex h-11 items-center gap-2 rounded-lg px-3.5 text-[15px] font-semibold md:hidden"
          >
            <SlidersHorizontal aria-hidden="true" size={16} strokeWidth={2} />
            {quantidadeFiltros > 0 ? `Filtros (${quantidadeFiltros})` : "Filtros"}
          </button>
          <CategoryChips
            categorias={categoriasFiltro}
            selecionada={selecionada}
            onSelecionar={setSelecionada}
            contagens={contagensCategorias}
          />

          {/* No celular estes filtros abrem pelo botão "Filtros"; no computador ficam na mesma linha. */}
          <div
            id="filtros-ofertas"
            className={`${filtrosAbertos ? "flex" : "hidden"} order-last w-full flex-wrap items-center gap-x-5 gap-y-1 md:order-none md:flex md:w-auto`}
          >
            <Seletor
              rotulo="Loja"
              valor={lojaSelecionada}
              ativo={lojaSelecionada !== "Todas"}
              aoMudar={setLojaSelecionada}
              className="w-full md:w-auto md:max-w-56"
            >
              {lojasComOfertas.map((loja) => (
                <option key={loja} value={loja}>
                  {loja === "Todas" ? "Todas as lojas" : loja}
                </option>
              ))}
            </Seletor>
            {[
              { rotulo: "Com cupom", ativo: soComCupom, setter: setSoComCupom },
              { rotulo: "Frete grátis", ativo: soFreteGratis, setter: setSoFreteGratis },
              { rotulo: "Preço no Pix", ativo: soPix, setter: setSoPix },
            ].map(({ rotulo, ativo, setter }) => (
              <label key={rotulo} className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-text">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setter(e.target.checked)}
                  className="h-[18px] w-[18px] accent-[rgb(var(--c-gold))]"
                />
                {rotulo}
              </label>
            ))}
            {quantidadeFiltros > 0 || selecionada !== "Todos" ? (
              <button
                type="button"
                onClick={() => {
                  setSelecionada("Todos");
                  setLojaSelecionada("Todas");
                  setSoComCupom(false);
                  setSoFreteGratis(false);
                  setSoPix(false);
                }}
                className="min-h-11 text-[15px] font-semibold text-gold underline underline-offset-4"
              >
                Limpar
              </button>
            ) : null}
          </div>

          <Seletor
            rotulo="Ordenar ofertas por preço ou desconto"
            valor={ordem}
            ativo={ordem !== "padrao"}
            aoMudar={(valor) => setOrdem(valor as Ordem)}
            className="max-md:w-full md:ml-auto"
          >
            <option value="padrao">Mais recentes</option>
            <option value="menor-preco">Menor preço</option>
            <option value="maior-preco">Maior preço</option>
            <option value="maior-desconto">Maior desconto</option>
            <option value="menor-desconto">Menor desconto</option>
          </Seletor>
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
            <div className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {ofertasDaPagina.map((oferta) => (
                <OfferCard key={oferta.id} oferta={oferta} />
              ))}
            </div>

            {totalPaginas > 1 && (
              <div className="mt-10 flex items-center justify-center gap-3">
                <button
                  onClick={() => irParaPagina(paginaSegura - 1)}
                  disabled={paginaSegura === 1}
                  className="chip min-h-11 rounded-lg px-4 text-[15px] font-semibold disabled:pointer-events-none disabled:opacity-40"
                >
                  Anterior
                </button>
                <span className="text-sm text-text-muted">
                  Página {paginaSegura} de {totalPaginas}
                </span>
                <button
                  onClick={() => irParaPagina(paginaSegura + 1)}
                  disabled={paginaSegura === totalPaginas}
                  className="chip min-h-11 rounded-lg px-4 text-[15px] font-semibold disabled:pointer-events-none disabled:opacity-40"
                >
                  Próxima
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
    // Em página guardada pronta, os filtros do endereço só são lidos no navegador. A reserva
    // mostra a lista sem filtro, para as ofertas aparecerem já no HTML (visitante e Google).
    <Suspense fallback={<GradeComFiltro ofertas={ofertas} params={SEM_PARAMETROS} />}>
      <GradeComParametros ofertas={ofertas} />
    </Suspense>
  );
}
