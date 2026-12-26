"use client";

import { useEffect, useMemo, useState } from "react";
import { EVENTO_IA_ALTEROU } from "@/components/admin/ComandoIA";
import Link from "next/link";
import {
  Archive,
  CircleAlert,
  CircleX,
  ClipboardCopy,
  Copy,
  Flame,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { Oferta, STATUS_LABEL, StatusOferta } from "@/lib/types";
import {
  duplicarOferta,
  arquivarOferta,
  excluirOferta,
  expirarOferta,
  listarOfertasPaginadas,
  listarOfertasParaBuscaAdmin,
  ofertaPassaNosFiltros,
  publicarOfertaAgora,
  reativarOfertaReportada,
  type FiltrosOfertasAdmin,
} from "@/lib/offers-repo";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Paginacao from "@/components/admin/Paginacao";
import {
  BotaoAcao,
  CaixaBusca,
  CampoFiltro,
  ImagemOuIcone,
  PainelFiltros,
  SeloStatus,
  classeSelectFiltro,
  formatarReal,
} from "@/components/admin/ListaAdminUI";
import { destaqueImperdivelAtivo, ofertaEstaExpirada } from "@/lib/oferta-status";
import { useBlackFridayAtiva } from "@/lib/black-friday";
import { textoCorrespondeBusca } from "@/lib/admin-search";
import { formatarDataPublicacao } from "@/lib/datas";
import { CATEGORIAS_ADMIN, LOJAS_AFILIADAS_ORDENADAS } from "@/lib/mock-data";
import { precoPrincipalDaOferta, urlCurtaDaOferta } from "@/lib/oferta-share";
import { resgateShopeeAtivo, textoComResgateShopee } from "@/lib/cupom-shopee";
import type { ResumoAvisosOferta } from "@/app/api/admin/ofertas/avisos/route";

const ITENS_POR_PAGINA = 30;

const MOTIVOS_AVISO: Record<string, string> = {
  promocao_vencida: "Promoção vencida",
  produto_acabou: "Produto acabou",
  preco_divergente: "Preço diferente",
};

const TOM_STATUS: Record<StatusOferta, Parameters<typeof SeloStatus>[0]["tom"]> = {
  rascunho: "cinza",
  pronta_para_revisar: "ambar",
  aprovada: "azul",
  publicada: "verde",
  enviada_whatsapp: "verde",
  agendada: "azul",
  expirada: "ambar",
  arquivada: "cinza",
};

const ROTULO_CURTO: Partial<Record<StatusOferta, string>> = {
  publicada: "Publicada",
  enviada_whatsapp: "No WhatsApp",
};

function podeRepublicar(oferta: Oferta) {
  if (oferta.status === "rascunho") return false;
  return (
    oferta.status === "expirada" ||
    oferta.status === "arquivada" ||
    (oferta.status === "publicada" && ofertaEstaExpirada(oferta))
  );
}

function ofertaCorrespondeBusca(oferta: Oferta, termo: string) {
  const vencida = ofertaEstaExpirada(oferta);
  return textoCorrespondeBusca(termo, [
    oferta.titulo,
    oferta.loja,
    oferta.categoria,
    oferta.marca,
    oferta.modelo,
    oferta.cupom,
    oferta.cupomDescricao,
    oferta.status,
    vencida ? "vencida expirada" : "",
    oferta.textoOriginal,
    oferta.textoPublicacao,
    oferta.observacoes,
    oferta.voltagem,
    oferta.cor,
    oferta.tamanho,
    oferta.capacidade,
    oferta.linkProduto,
    oferta.ofertaBlack ? "black friday oferta black" : "",
    oferta.destaqueImperdivel ? "promocao imperdivel destaque destaque home" : "",
    oferta.precoObservacao,
    oferta.criadoEm,
    oferta.publicadoEm,
  ]);
}

function textoDaPublicacao(oferta: Oferta) {
  if (oferta.textoPublicacao?.trim()) return textoComResgateShopee(oferta.textoPublicacao.trim(), oferta);
  const preco = precoPrincipalDaOferta(oferta);
  const texto = [
    oferta.titulo,
    oferta.precoAntigo ? `De ${formatarReal(oferta.precoAntigo)}` : "",
    preco != null ? `Por ${formatarReal(preco)}` : "",
    oferta.cupom ? `Cupom: ${oferta.cupom}` : "",
    urlCurtaDaOferta(oferta.slug, oferta.atualizadoEm),
  ]
    .filter(Boolean)
    .join("\n");
  return textoComResgateShopee(texto, oferta);
}

function contarFiltros(filtros: FiltrosOfertasAdmin) {
  return Object.values(filtros).filter(Boolean).length;
}

export default function ListaOfertasPage() {
  const supabase = criarClienteNavegador();
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const blackFridayAtiva = useBlackFridayAtiva();
  const [resultadosBusca, setResultadosBusca] = useState<Oferta[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [acaoEmAndamento, setAcaoEmAndamento] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState("");
  const [aviso, setAviso] = useState("");
  const [buscaDigitada, setBuscaDigitada] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [filtros, setFiltros] = useState<FiltrosOfertasAdmin>({});
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [totalItens, setTotalItens] = useState(0);
  const [avisos, setAvisos] = useState<Record<string, ResumoAvisosOferta>>({});
  const [avisosAbertos, setAvisosAbertos] = useState<Oferta | null>(null);

  const emBusca = Boolean(buscaAplicada.trim());
  const filtrosAtivos = contarFiltros(filtros);

  const ofertasVisiveis = useMemo(() => {
    if (!emBusca) return ofertas;
    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
    return (resultadosBusca ?? []).slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [emBusca, ofertas, paginaAtual, resultadosBusca]);

  async function carregarPaginaNormal(pagina = paginaAtual) {
    setCarregando(true);
    try {
      const resultado = await listarOfertasPaginadas(supabase, pagina, ITENS_POR_PAGINA, filtros);
      const ultimaPagina = Math.max(1, Math.ceil(resultado.total / ITENS_POR_PAGINA));

      if (resultado.total > 0 && resultado.itens.length === 0 && pagina > ultimaPagina) {
        setPaginaAtual(ultimaPagina);
        return;
      }

      setOfertas(resultado.itens);
      setTotalItens(resultado.total);
      setResultadosBusca(null);
    } catch (erro) {
      console.error(erro);
      setErroAcao("Não foi possível carregar as ofertas. Atualize a página.");
    } finally {
      setCarregando(false);
    }
  }

  async function executarBusca(termo: string, paginaPreferida = 1) {
    const termoLimpo = termo.trim();
    if (!termoLimpo) return;

    setCarregando(true);
    try {
      // A listagem normal traz só uma página do Supabase. A carga completa
      // acontece apenas quando há pesquisa, preservando a busca tolerante a
      // acentos e por partes do texto que já existia no painel.
      const todas = await listarOfertasParaBuscaAdmin(supabase);
      const filtradas = todas.filter(
        (oferta) => ofertaPassaNosFiltros(oferta, filtros) && ofertaCorrespondeBusca(oferta, termoLimpo)
      );
      const ultimaPagina = Math.max(1, Math.ceil(filtradas.length / ITENS_POR_PAGINA));

      setResultadosBusca(filtradas);
      setOfertas([]);
      setTotalItens(filtradas.length);
      setPaginaAtual(Math.min(Math.max(1, paginaPreferida), ultimaPagina));
    } catch (erro) {
      console.error(erro);
      setErroAcao("Não foi possível pesquisar agora. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  function aoPesquisar() {
    const termo = buscaDigitada.trim();
    if (!termo) {
      limparBusca();
      return;
    }
    if (termo === buscaAplicada) {
      void executarBusca(termo, 1);
      return;
    }
    setBuscaAplicada(termo);
    setPaginaAtual(1);
  }

  function limparBusca() {
    setBuscaDigitada("");
    if (!buscaAplicada) return;
    setBuscaAplicada("");
    setResultadosBusca(null);
    setPaginaAtual(1);
    setCarregando(true);
  }

  function mudarFiltro(campo: keyof FiltrosOfertasAdmin, valor: string) {
    setFiltros((atual) => ({ ...atual, [campo]: valor || undefined }));
    setPaginaAtual(1);
  }

  async function recarregar() {
    if (emBusca) {
      await executarBusca(buscaAplicada, paginaAtual);
      return;
    }
    await carregarPaginaNormal(paginaAtual);
  }

  // Recarrega a lista quando um comando de IA (campo no topo) altera dados.
  useEffect(() => {
    const aoAlterar = () => void recarregar();
    window.addEventListener(EVENTO_IA_ALTEROU, aoAlterar);
    return () => window.removeEventListener(EVENTO_IA_ALTEROU, aoAlterar);
  });

  // Sem pesquisa: cada página (com os filtros) vem direto do Supabase.
  useEffect(() => {
    if (!buscaAplicada) void carregarPaginaNormal(paginaAtual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginaAtual, buscaAplicada, filtros]);

  // Com pesquisa: carrega tudo uma vez e pagina no navegador.
  useEffect(() => {
    if (buscaAplicada) void executarBusca(buscaAplicada, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscaAplicada, filtros]);

  // Avisos dos visitantes ("promoção vencida" etc.) das ofertas na tela.
  const idsVisiveis = ofertasVisiveis.map((oferta) => oferta.id).join(",");
  useEffect(() => {
    if (!idsVisiveis) return;
    let cancelado = false;
    fetch(`/api/admin/ofertas/avisos?ids=${idsVisiveis}`, { cache: "no-store" })
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .then((dados) => {
        if (!cancelado && dados?.avisos) setAvisos(dados.avisos);
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [idsVisiveis]);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = window.setTimeout(() => setAviso(""), 2600);
    return () => window.clearTimeout(temporizador);
  }, [aviso]);

  // Ao abrir a lista (ex.: depois de publicar), começa sempre do topo.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  function mudarPagina(pagina: number) {
    setPaginaAtual(pagina);
    window.setTimeout(() => {
      document.getElementById("inicio-lista-ofertas")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  async function executar(oferta: Oferta, acao: () => Promise<unknown>, mensagemErro: string, sucesso?: string) {
    setErroAcao("");
    setAcaoEmAndamento(oferta.id);
    try {
      await acao();
      await recarregar();
      if (sucesso) setAviso(sucesso);
    } catch (erro) {
      console.error(erro);
      setErroAcao(mensagemErro);
    } finally {
      setAcaoEmAndamento(null);
    }
  }

  function aoDuplicar(oferta: Oferta) {
    void executar(
      oferta,
      () => duplicarOferta(supabase, oferta.id),
      "Não foi possível duplicar esta oferta.",
      "Cópia criada como rascunho."
    );
  }

  function aoPublicar(oferta: Oferta, republicar = false) {
    const acao = republicar ? "Republicar" : "Publicar";
    const detalheValidade =
      ofertaEstaExpirada(oferta) && oferta.validadePromocao
        ? "\n\nA validade antiga já venceu e será removida para a oferta voltar ao ar."
        : "";
    if (!window.confirm(`${acao} "${oferta.titulo}" agora no site?${detalheValidade}`)) return;
    void executar(
      oferta,
      () => publicarOfertaAgora(supabase, oferta),
      `Não foi possível ${republicar ? "republicar" : "publicar"} a oferta. Tente novamente.`,
      republicar ? "Oferta republicada." : "Oferta publicada."
    );
  }

  function aoExpirar(oferta: Oferta) {
    if (!window.confirm(`Expirar "${oferta.titulo}"? Ela continua no site em cinza, como promoção encerrada, e pode ser republicada depois.`)) return;
    void executar(oferta, () => expirarOferta(supabase, oferta.id), "Não foi possível expirar esta oferta.", "Oferta expirada.");
  }

  function aoArquivar(oferta: Oferta) {
    if (oferta.status === "arquivada") return;
    if (!window.confirm(`Arquivar "${oferta.titulo}"? A oferta será ocultada dos clientes, mas continuará disponível no painel administrativo.`)) return;
    void executar(oferta, () => arquivarOferta(supabase, oferta.id), "Não foi possível arquivar esta oferta. Tente novamente.", "Oferta arquivada.");
  }

  function aoExcluir(oferta: Oferta) {
    if (!window.confirm(`Excluir "${oferta.titulo}"? Essa ação não pode ser desfeita.`)) return;
    void executar(oferta, () => excluirOferta(supabase, oferta.id), "Não foi possível excluir esta oferta.", "Oferta excluída.");
  }

  async function aoCopiarPublicacao(oferta: Oferta) {
    try {
      await navigator.clipboard.writeText(textoDaPublicacao(oferta));
      setAviso(oferta.textoPublicacao ? "Texto da publicação copiado." : "Sem texto salvo: copiei título, preço e link.");
    } catch {
      setErroAcao("Não foi possível copiar. Verifique a permissão do navegador.");
    }
  }

  async function aoCompartilhar(oferta: Oferta) {
    const url = urlCurtaDaOferta(oferta.slug, oferta.atualizadoEm);
    try {
      if (navigator.share) {
        const text = textoDaPublicacao(oferta);
        // O celular cola a "url" no fim do texto; com resgate da Shopee, o link do cupom precisa ser o último.
        await navigator.share(resgateShopeeAtivo(oferta) ? { title: oferta.titulo, text } : { title: oferta.titulo, text, url });
      } else {
        await navigator.clipboard.writeText(url);
        setAviso("Link da oferta copiado.");
      }
    } catch (erro) {
      if ((erro as Error)?.name !== "AbortError") setErroAcao("Não foi possível compartilhar.");
    }
  }

  function aoZerarAvisos(oferta: Oferta) {
    const reativa = oferta.status === "expirada";
    const pergunta = reativa
      ? `Zerar os avisos e colocar "${oferta.titulo}" de volta no ar?`
      : `Zerar os avisos de "${oferta.titulo}"?`;
    if (!window.confirm(pergunta)) return;
    setAvisosAbertos(null);
    void executar(
      oferta,
      async () => {
        await reativarOfertaReportada(supabase, oferta.id);
        setAvisos((atual) => {
          const proximo = { ...atual };
          delete proximo[oferta.id];
          return proximo;
        });
      },
      "Não foi possível zerar os avisos.",
      reativa ? "Avisos zerados e oferta de volta no ar." : "Avisos zerados."
    );
  }

  const resumoAvisosAbertos = avisosAbertos ? avisos[avisosAbertos.id] : undefined;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Ofertas</h1>
          <p className="mt-0.5 text-sm text-ink/55">Promoções do site</p>
        </div>
        <Link
          href="/admin/ofertas/nova"
          className="admin-action hidden items-center gap-1.5 rounded-[14px] border px-4 py-2.5 text-sm font-semibold shadow-sm sm:inline-flex"
        >
          <Plus aria-hidden="true" size={17} /> Nova oferta
        </Link>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div>
          <CaixaBusca
            id="pesquisa-ofertas"
            valor={buscaDigitada}
            onChange={setBuscaDigitada}
            onSubmit={aoPesquisar}
            onLimpar={limparBusca}
            placeholder="Pesquisar ofertas..."
          />
          <p className="mt-2 px-1 text-xs font-medium text-ink/55">
            {carregando
              ? "Carregando..."
              : `${totalItens.toLocaleString("pt-BR")} ${totalItens === 1 ? "oferta" : "ofertas"} · ${ITENS_POR_PAGINA} por página`}
            {buscaAplicada ? <> · busca por “{buscaAplicada}”</> : null}
          </p>
        </div>

        <PainelFiltros ativos={filtrosAtivos} onLimpar={() => { setFiltros({}); setPaginaAtual(1); }}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
            <CampoFiltro label="Status">
              <select value={filtros.status ?? ""} onChange={(e) => mudarFiltro("status", e.target.value)} className={classeSelectFiltro}>
                <option value="">Todos os status</option>
                {Object.entries(STATUS_LABEL).map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>{rotulo}</option>
                ))}
              </select>
            </CampoFiltro>
            <CampoFiltro label="Loja">
              <select value={filtros.loja ?? ""} onChange={(e) => mudarFiltro("loja", e.target.value)} className={classeSelectFiltro}>
                <option value="">Todas as lojas</option>
                {LOJAS_AFILIADAS_ORDENADAS.map((loja) => (
                  <option key={loja} value={loja}>{loja}</option>
                ))}
              </select>
            </CampoFiltro>
            <CampoFiltro label="Categoria">
              <select value={filtros.categoria ?? ""} onChange={(e) => mudarFiltro("categoria", e.target.value)} className={classeSelectFiltro}>
                <option value="">Todas as categorias</option>
                {CATEGORIAS_ADMIN.map((categoria) => (
                  <option key={categoria} value={categoria}>{categoria}</option>
                ))}
              </select>
            </CampoFiltro>
          </div>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink/70">Período de cadastro</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md">
            <CampoFiltro label="De">
              <input type="date" value={filtros.cadastradaDe ?? ""} max={filtros.cadastradaAte} onChange={(e) => mudarFiltro("cadastradaDe", e.target.value)} className={classeSelectFiltro} />
            </CampoFiltro>
            <CampoFiltro label="Até">
              <input type="date" value={filtros.cadastradaAte ?? ""} min={filtros.cadastradaDe} onChange={(e) => mudarFiltro("cadastradaAte", e.target.value)} className={classeSelectFiltro} />
            </CampoFiltro>
          </div>
          <p className="mt-2 text-xs text-ink/50">Filtra pela data em que a oferta foi cadastrada no sistema.</p>
        </PainelFiltros>
      </div>

      {erroAcao && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-[16px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {erroAcao}
          <button type="button" onClick={() => setErroAcao("")} aria-label="Fechar aviso"><X size={16} /></button>
        </div>
      )}

      <div id="inicio-lista-ofertas" className="scroll-mt-4" />

      {carregando ? (
        <ul className="mt-5 grid gap-4 lg:grid-cols-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="h-[300px] animate-pulse rounded-[22px] border border-slate-200 bg-white" />
          ))}
        </ul>
      ) : totalItens === 0 ? (
        <div className="mt-5 rounded-[22px] border border-slate-200 bg-white p-6 text-sm text-ink/60 shadow-sm">
          {emBusca
            ? <>Nenhuma oferta encontrada para <strong>“{buscaAplicada}”</strong>. Tente outro termo ou limpe a pesquisa.</>
            : filtrosAtivos
              ? "Nenhuma oferta com esses filtros."
              : <>Nenhuma oferta cadastrada ainda. Toque em <strong>Nova oferta</strong> para começar.</>}
        </div>
      ) : (
        <>
          <ul className="mt-5 grid gap-4 lg:grid-cols-2">
            {ofertasVisiveis.map((oferta) => {
              const expirada = ofertaEstaExpirada(oferta);
              const republicavel = podeRepublicar(oferta);
              const executando = acaoEmAndamento === oferta.id;
              const statusVisual: StatusOferta =
                oferta.status === "arquivada" ? "arquivada" : expirada ? "expirada" : oferta.status;
              const preco = precoPrincipalDaOferta(oferta);
              const resumoAvisos = avisos[oferta.id];
              const dataPostagem = oferta.publicadoEm ?? oferta.criadoEm;

              return (
                <li
                  key={oferta.id}
                  className={`flex flex-col overflow-hidden rounded-[22px] border bg-white shadow-sm transition ${executando ? "opacity-60" : ""} ${blackFridayAtiva && oferta.ofertaBlack ? "border-zinc-800 ring-1 ring-zinc-800" : "border-slate-200"}`}
                >
                  <div className="flex gap-4 p-4 sm:p-5">
                    <ImagemOuIcone src={oferta.imagemPrincipal} alt="" Icone={Package} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-[15px] font-bold uppercase leading-snug text-ink">
                          {oferta.titulo}
                        </p>
                        <SeloStatus tom={TOM_STATUS[statusVisual]}>
                          {ROTULO_CURTO[statusVisual] ?? STATUS_LABEL[statusVisual]}
                        </SeloStatus>
                      </div>
                      <p className="mt-1 truncate text-sm text-ink/55">
                        {oferta.loja} · {oferta.categoria}
                      </p>
                      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink/60">
                        {oferta.status === "agendada" && oferta.agendadoPara
                          ? `Agendada para: ${formatarDataPublicacao(oferta.agendadoPara)}`
                          : oferta.publicadoEm
                            ? `Postada em: ${formatarDataPublicacao(dataPostagem)}`
                            : `Cadastrada em: ${formatarDataPublicacao(oferta.criadoEm)}`}
                      </p>
                      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                        {preco != null ? (
                          <span className="text-lg font-bold text-ink">{formatarReal(preco)}</span>
                        ) : (
                          <span className="text-sm text-ink/50">Preço não informado</span>
                        )}
                        {oferta.precoAntigo ? (
                          <span className="text-sm text-ink/45 line-through">{formatarReal(oferta.precoAntigo)}</span>
                        ) : null}
                      </p>
                      {((blackFridayAtiva && oferta.ofertaBlack) || destaqueImperdivelAtivo(oferta) || oferta.cupom) && (
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                          {destaqueImperdivelAtivo(oferta) && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200">
                              <Flame aria-hidden="true" size={12} /> Imperdível
                            </span>
                          )}
                          {blackFridayAtiva && oferta.ofertaBlack && (
                            <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[#f3c45c]">Oferta Black</span>
                          )}
                          {oferta.cupom && (
                            <span className="rounded-full bg-violet-50 px-2 py-0.5 text-violet-700 ring-1 ring-violet-200">
                              Cupom {oferta.cupom}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-auto grid grid-cols-6 gap-2 border-t border-slate-100 p-3 sm:p-4">
                    <BotaoAcao Icone={Pencil} label="Editar" href={`/admin/ofertas/${oferta.id}/editar`} className="col-span-2" />
                    <BotaoAcao Icone={Copy} label="Duplicar" onClick={() => aoDuplicar(oferta)} disabled={executando} className="col-span-2" />
                    {oferta.status === "rascunho" ? (
                      <BotaoAcao Icone={Send} label="Publicar" destaque onClick={() => aoPublicar(oferta)} disabled={executando} className="col-span-2" />
                    ) : republicavel ? (
                      <BotaoAcao Icone={RotateCcw} label="Republicar" destaque onClick={() => aoPublicar(oferta, true)} disabled={executando} className="col-span-2" />
                    ) : (
                      <BotaoAcao
                        Icone={CircleX}
                        label="Expirar"
                        onClick={() => aoExpirar(oferta)}
                        disabled={executando || oferta.status !== "publicada"}
                        title={oferta.status !== "publicada" ? "Só ofertas publicadas podem ser expiradas" : undefined}
                        className="col-span-2"
                      />
                    )}
                    <BotaoAcao
                      Icone={Archive}
                      label={oferta.status === "arquivada" ? "Arquivada" : "Arquivar"}
                      onClick={() => aoArquivar(oferta)}
                      disabled={executando || oferta.status === "arquivada"}
                      className="col-span-2"
                    />
                    <BotaoAcao
                      Icone={CircleAlert}
                      label="Avisos"
                      contador={resumoAvisos?.total}
                      onClick={() => setAvisosAbertos(oferta)}
                      className="col-span-2"
                    />
                    <BotaoAcao Icone={ClipboardCopy} label="Copiar publicação" onClick={() => void aoCopiarPublicacao(oferta)} className="col-span-2 !text-[12px]" />
                    <BotaoAcao Icone={Share2} label="Compartilhar" onClick={() => void aoCompartilhar(oferta)} className="col-span-3" />
                    <BotaoAcao Icone={Trash2} label="Excluir" perigo onClick={() => aoExcluir(oferta)} disabled={executando} className="col-span-3" />
                  </div>
                </li>
              );
            })}
          </ul>

          <Paginacao
            paginaAtual={paginaAtual}
            totalItens={totalItens}
            itensPorPagina={ITENS_POR_PAGINA}
            onChange={mudarPagina}
            carregando={carregando}
          />
        </>
      )}

      <Link
        href="/admin/ofertas/nova"
        aria-label="Nova oferta"
        className="fixed bottom-5 right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-[#35215d] text-white shadow-lg shadow-black/20 transition hover:bg-[#4a2f7f] sm:hidden"
      >
        <Plus aria-hidden="true" size={26} />
      </Link>

      {aviso && (
        <p role="status" className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#221333] px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {aviso}
        </p>
      )}

      {avisosAbertos && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-black/35 p-3 sm:place-items-center"
          onClick={() => setAvisosAbertos(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-avisos"
            className="w-full max-w-md rounded-[22px] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="titulo-avisos" className="text-base font-bold text-ink">Avisos dos visitantes</h2>
                <p className="mt-0.5 line-clamp-2 text-sm text-ink/55">{avisosAbertos.titulo}</p>
              </div>
              <button type="button" onClick={() => setAvisosAbertos(null)} aria-label="Fechar" className="grid h-8 w-8 place-items-center rounded-full hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            {resumoAvisos(resumoAvisosAbertos)}

            <p className="mt-3 text-xs text-ink/50">
              Com 3 avisos de visitantes diferentes a oferta é marcada como expirada automaticamente.
            </p>

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {resumoAvisosAbertos?.total || avisosAbertos.status === "expirada" ? (
                <button
                  type="button"
                  onClick={() => aoZerarAvisos(avisosAbertos)}
                  className="admin-action rounded-xl border px-4 py-2 text-sm font-semibold"
                >
                  {avisosAbertos.status === "expirada" ? "Zerar avisos e reativar" : "Zerar avisos"}
                </button>
              ) : null}
              <button type="button" onClick={() => setAvisosAbertos(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-ink hover:bg-slate-50">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function resumoAvisos(resumo?: ResumoAvisosOferta) {
  if (!resumo?.total) {
    return <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-ink/60">Nenhum aviso registrado para esta oferta.</p>;
  }
  return (
    <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
      <ul className="space-y-1.5 text-sm text-ink">
        {Object.entries(resumo.motivos).map(([motivo, total]) => (
          <li key={motivo} className="flex justify-between gap-3">
            <span>{MOTIVOS_AVISO[motivo] ?? motivo}</span>
            <strong>{total}</strong>
          </li>
        ))}
      </ul>
      {resumo.ultimoEm && (
        <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-ink/55">
          Último aviso em {formatarDataPublicacao(resumo.ultimoEm)}
        </p>
      )}
    </div>
  );
}
