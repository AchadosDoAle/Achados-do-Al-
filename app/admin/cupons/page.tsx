"use client";

import { useEffect, useMemo, useState } from "react";
import { EVENTO_IA_ALTEROU } from "@/components/admin/ComandoIA";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CircleX,
  ClipboardCopy,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { Cupom } from "@/lib/types";
import {
  cupomExpirado,
  cupomPassaNosFiltros,
  alterarSituacaoCupom,
  duplicarCupom,
  excluirCupom,
  listarCuponsPaginados,
  listarCuponsParaBuscaAdmin,
  listarLojasCuponsAdmin,
  type FiltrosCuponsAdmin,
} from "@/lib/coupons-repo";
import { criarClienteNavegador } from "@/lib/supabase/client";
import Paginacao from "@/components/admin/Paginacao";
import {
  BotaoAcao,
  CaixaBusca,
  CampoFiltro,
  PainelFiltros,
  SeloStatus,
  classeSelectFiltro,
} from "@/components/admin/ListaAdminUI";
import { textoCorrespondeBusca } from "@/lib/admin-search";
import { formatarDataPublicacao } from "@/lib/datas";
import { montarRelatorioCupons } from "@/lib/cupom-relatorio";
import { urlCurtaDoCupom, beneficioCupom, formatarValidadeCupom } from "@/lib/cupom-share";

const ITENS_POR_PAGINA = 30;

function cupomCorrespondeBusca(cupom: Cupom, termo: string) {
  const expirado = cupomExpirado(cupom);
  return textoCorrespondeBusca(termo, [
    cupom.nomeCupom,
    cupom.loja,
    cupom.descricao,
    cupom.observacoes,
    cupom.valorCupom,
    cupom.descontoPercentual,
    cupom.validade,
    cupom.ativo ? "ativo" : "inativo arquivado",
    expirado ? "vencido vencida expirado expirada esgotado" : "",
    cupom.linkProdutos,
    cupom.criadoEm,
    cupom.publicadoEm,
    cupom.relampago ? "cupom relampago relâmpago" : "",
  ]);
}

function textoParaCompartilhar(cupom: Cupom) {
  return [
    `CUPOM ${cupom.nomeCupom}`,
    cupom.loja,
    beneficioCupom(cupom),
    cupom.descricao,
    `Validade: ${formatarValidadeCupom(cupom.validade)}`,
    urlCurtaDoCupom(cupom.id),
  ]
    .filter(Boolean)
    .join("\n");
}

function corDeTexto(hex: string) {
  const limpo = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(limpo)) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(limpo.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 160 ? "#221333" : "#ffffff";
}

export default function ListaCuponsPage() {
  const supabase = criarClienteNavegador();
  const router = useRouter();
  const [cupons, setCupons] = useState<Cupom[]>([]);
  const [resultadosBusca, setResultadosBusca] = useState<Cupom[] | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [buscaDigitada, setBuscaDigitada] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [filtros, setFiltros] = useState<FiltrosCuponsAdmin>({});
  const [lojas, setLojas] = useState<string[]>([]);
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [totalItens, setTotalItens] = useState(0);
  const [cuponsSelecionados, setCuponsSelecionados] = useState<Record<string, Cupom>>({});
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const emBusca = Boolean(buscaAplicada.trim());
  const filtrosAtivos = Object.values(filtros).filter(Boolean).length;

  const selecionados = useMemo(() => Object.values(cuponsSelecionados), [cuponsSelecionados]);
  const relatorioSelecionados = useMemo(() => montarRelatorioCupons(selecionados), [selecionados]);

  const cuponsVisiveis = useMemo(() => {
    if (!emBusca) return cupons;
    const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
    return (resultadosBusca ?? []).slice(inicio, inicio + ITENS_POR_PAGINA);
  }, [cupons, emBusca, paginaAtual, resultadosBusca]);

  async function carregarPaginaNormal(pagina = paginaAtual) {
    setCarregando(true);
    try {
      const resultado = await listarCuponsPaginados(supabase, pagina, ITENS_POR_PAGINA, filtros);
      const ultimaPagina = Math.max(1, Math.ceil(resultado.total / ITENS_POR_PAGINA));
      if (resultado.total > 0 && resultado.itens.length === 0 && pagina > ultimaPagina) {
        setPaginaAtual(ultimaPagina);
        return;
      }
      setCupons(resultado.itens);
      setTotalItens(resultado.total);
      setResultadosBusca(null);
    } catch (falha) {
      console.error(falha);
      setErro("Não foi possível carregar os cupons. Atualize a página.");
    } finally {
      setCarregando(false);
    }
  }

  async function executarBusca(termo: string, paginaPreferida = 1) {
    const termoLimpo = termo.trim();
    if (!termoLimpo) return;
    setCarregando(true);
    try {
      const todos = await listarCuponsParaBuscaAdmin(supabase);
      const filtrados = todos.filter(
        (cupom) => cupomPassaNosFiltros(cupom, filtros) && cupomCorrespondeBusca(cupom, termoLimpo)
      );
      const ultimaPagina = Math.max(1, Math.ceil(filtrados.length / ITENS_POR_PAGINA));
      setResultadosBusca(filtrados);
      setCupons([]);
      setTotalItens(filtrados.length);
      setPaginaAtual(Math.min(Math.max(1, paginaPreferida), ultimaPagina));
    } catch (falha) {
      console.error(falha);
      setErro("Não foi possível pesquisar agora. Tente novamente.");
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
  }

  function mudarFiltro(campo: keyof FiltrosCuponsAdmin, valor: string) {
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

  useEffect(() => {
    if (!buscaAplicada) void carregarPaginaNormal(paginaAtual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginaAtual, buscaAplicada, filtros]);

  useEffect(() => {
    if (buscaAplicada) void executarBusca(buscaAplicada, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscaAplicada, filtros]);

  useEffect(() => {
    listarLojasCuponsAdmin(supabase).then(setLojas).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
      document.getElementById("inicio-lista-cupons")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  function alternarSelecao(cupom: Cupom) {
    setCuponsSelecionados((atual) => {
      const proximo = { ...atual };
      if (proximo[cupom.id]) delete proximo[cupom.id];
      else proximo[cupom.id] = cupom;
      return proximo;
    });
  }

  function selecionarVisiveis() {
    setCuponsSelecionados((atual) => {
      const proximo = { ...atual };
      for (const cupom of cuponsVisiveis) proximo[cupom.id] = cupom;
      return proximo;
    });
  }

  async function copiarRelatorio() {
    if (!relatorioSelecionados) return;
    try {
      await navigator.clipboard.writeText(relatorioSelecionados);
      setAviso("Relatório copiado!");
    } catch {
      setErro("Não foi possível copiar automaticamente.");
    }
  }

  async function compartilharRelatorio() {
    if (!relatorioSelecionados) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Cupons selecionados — Achado do Alê", text: relatorioSelecionados });
      } else {
        await navigator.clipboard.writeText(relatorioSelecionados);
        setAviso("Relatório copiado para compartilhar!");
      }
    } catch {
      // Cancelar o menu de compartilhamento não é erro.
    }
  }

  async function copiarCupom(cupom: Cupom) {
    try {
      await navigator.clipboard.writeText(textoParaCompartilhar(cupom));
      setAviso(`Cupom ${cupom.nomeCupom} copiado!`);
    } catch {
      setErro("Não foi possível copiar. Verifique a permissão do navegador.");
    }
  }

  async function compartilharCupom(cupom: Cupom) {
    try {
      if (navigator.share) {
        await navigator.share({ title: `Cupom ${cupom.nomeCupom}`, text: textoParaCompartilhar(cupom), url: urlCurtaDoCupom(cupom.id) });
      } else {
        await copiarCupom(cupom);
      }
    } catch (falha) {
      if ((falha as Error)?.name !== "AbortError") setErro("Não foi possível compartilhar.");
    }
  }

  async function executar(cupom: Cupom, acao: () => Promise<unknown>, mensagemErro: string, sucesso?: string) {
    setErro("");
    setOcupado(cupom.id);
    try {
      await acao();
      await recarregar();
      if (sucesso) setAviso(sucesso);
    } catch (falha) {
      console.error(falha);
      setErro(`${mensagemErro} ${(falha as Error)?.message ?? ""}`.trim());
    } finally {
      setOcupado(null);
    }
  }

  function mudarSituacao(cupom: Cupom, acao: "arquivar" | "vencer" | "reativar") {
    const rotulo =
      acao === "arquivar"
        ? "arquivar (sai do site)"
        : acao === "vencer"
          ? "marcar como vencido"
          : "reativar (volta ao site sem data de validade)";
    if (!window.confirm(`Deseja ${rotulo} o cupom ${cupom.nomeCupom}?`)) return;
    void executar(cupom, () => alterarSituacaoCupom(supabase, cupom.id, acao), "Erro ao atualizar o cupom.", `Cupom ${cupom.nomeCupom} atualizado.`);
  }

  async function aoDuplicar(cupom: Cupom) {
    setErro("");
    setOcupado(cupom.id);
    try {
      const copia = await duplicarCupom(supabase, cupom.id);
      router.push(`/admin/cupons/${copia.id}/editar`);
    } catch (falha) {
      console.error(falha);
      setErro("Não foi possível duplicar este cupom.");
      setOcupado(null);
    }
  }

  function aoExcluir(cupom: Cupom) {
    if (!window.confirm(`Excluir o cupom ${cupom.nomeCupom}? Essa ação não pode ser desfeita.`)) return;
    void executar(
      cupom,
      async () => {
        await excluirCupom(supabase, cupom.id);
        setCuponsSelecionados((atual) => {
          const proximo = { ...atual };
          delete proximo[cupom.id];
          return proximo;
        });
      },
      "Não foi possível excluir o cupom.",
      "Cupom excluído."
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Cupons</h1>
          <p className="mt-0.5 text-sm text-ink/55">Cupons de desconto do site</p>
        </div>
        <Link
          href="/admin/cupons/novo"
          className="admin-action hidden items-center gap-1.5 rounded-[14px] border px-4 py-2.5 text-sm font-semibold shadow-sm sm:inline-flex"
        >
          <Plus aria-hidden="true" size={17} /> Novo cupom
        </Link>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
        <div>
          <CaixaBusca
            id="pesquisa-cupons"
            valor={buscaDigitada}
            onChange={setBuscaDigitada}
            onSubmit={aoPesquisar}
            onLimpar={limparBusca}
            placeholder="Pesquisar cupons..."
          />
          <p className="mt-2 px-1 text-xs font-medium text-ink/55">
            {carregando
              ? "Carregando..."
              : `${totalItens.toLocaleString("pt-BR")} ${totalItens === 1 ? "cupom" : "cupons"} · ${ITENS_POR_PAGINA} por página`}
            {buscaAplicada ? <> · busca por “{buscaAplicada}”</> : null}
          </p>
        </div>

        <PainelFiltros ativos={filtrosAtivos} onLimpar={() => { setFiltros({}); setPaginaAtual(1); }}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <CampoFiltro label="Status">
              <select value={filtros.situacao ?? ""} onChange={(e) => mudarFiltro("situacao", e.target.value)} className={classeSelectFiltro}>
                <option value="">Todos os status</option>
                <option value="ativos">Ativos</option>
                <option value="vencidos">Vencidos</option>
                <option value="arquivados">Arquivados</option>
                <option value="relampago">Relâmpago</option>
              </select>
            </CampoFiltro>
            <CampoFiltro label="Loja">
              <select value={filtros.loja ?? ""} onChange={(e) => mudarFiltro("loja", e.target.value)} className={classeSelectFiltro}>
                <option value="">Todas as lojas</option>
                {lojas.map((loja) => (
                  <option key={loja} value={loja}>{loja}</option>
                ))}
              </select>
            </CampoFiltro>
          </div>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink/70">Período de cadastro</p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md">
            <CampoFiltro label="De">
              <input type="date" value={filtros.cadastradoDe ?? ""} max={filtros.cadastradoAte} onChange={(e) => mudarFiltro("cadastradoDe", e.target.value)} className={classeSelectFiltro} />
            </CampoFiltro>
            <CampoFiltro label="Até">
              <input type="date" value={filtros.cadastradoAte ?? ""} min={filtros.cadastradoDe} onChange={(e) => mudarFiltro("cadastradoAte", e.target.value)} className={classeSelectFiltro} />
            </CampoFiltro>
          </div>
          <p className="mt-2 text-xs text-ink/50">Filtra pela data em que o cupom foi cadastrado no sistema.</p>
        </PainelFiltros>
      </div>

      <section className="mt-3 rounded-[18px] border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink">
            <strong>Mini relatório</strong>{" "}
            <span className="text-ink/55">
              · {selecionados.length} selecionado{selecionados.length === 1 ? "" : "s"} (marque nos cards)
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={selecionarVisiveis} disabled={cuponsVisiveis.length === 0} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50 disabled:opacity-45">
              Selecionar desta tela
            </button>
            {selecionados.length > 0 && (
              <>
                <button type="button" onClick={copiarRelatorio} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50">
                  Copiar relatório
                </button>
                <button type="button" onClick={compartilharRelatorio} className="admin-action rounded-xl border px-3 py-1.5 text-xs font-semibold">
                  Compartilhar
                </button>
                <button type="button" onClick={() => setCuponsSelecionados({})} className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-slate-50">
                  Limpar seleção
                </button>
              </>
            )}
          </div>
        </div>
        {selecionados.length > 0 && (
          <textarea
            readOnly
            aria-label="Prévia do relatório"
            value={relatorioSelecionados}
            rows={Math.min(10, Math.max(4, selecionados.length * 3))}
            className="mt-3 w-full resize-y rounded-[14px] border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs leading-5 text-ink outline-none"
          />
        )}
      </section>

      {erro && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-[16px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {erro}
          <button type="button" onClick={() => setErro("")} aria-label="Fechar aviso"><X size={16} /></button>
        </div>
      )}

      <div id="inicio-lista-cupons" className="scroll-mt-4" />

      {carregando ? (
        <ul className="mt-5 grid gap-4 lg:grid-cols-2" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="h-[260px] animate-pulse rounded-[22px] border border-slate-200 bg-white" />
          ))}
        </ul>
      ) : totalItens === 0 ? (
        <div className="mt-5 rounded-[22px] border border-slate-200 bg-white p-6 text-sm text-ink/60 shadow-sm">
          {emBusca
            ? <>Nenhum cupom encontrado para <strong>“{buscaAplicada}”</strong>. Tente outro termo ou limpe a pesquisa.</>
            : filtrosAtivos
              ? "Nenhum cupom com esses filtros."
              : "Nenhum cupom cadastrado ainda."}
        </div>
      ) : (
        <>
          <ul className="mt-5 grid gap-4 lg:grid-cols-2">
            {cuponsVisiveis.map((cupom) => {
              const expirado = cupomExpirado(cupom);
              const executando = ocupado === cupom.id;
              const beneficio = beneficioCupom(cupom);
              const link = cupom.linkResgate || cupom.linkProdutos;
              const selecionado = Boolean(cuponsSelecionados[cupom.id]);

              return (
                <li
                  key={cupom.id}
                  className={`flex flex-col overflow-hidden rounded-[22px] border bg-white shadow-sm transition ${executando ? "opacity-60" : ""} ${selecionado ? "border-[#7655a4] ring-1 ring-[#7655a4]/40" : "border-slate-200"}`}
                >
                  <div className="flex gap-4 p-4 sm:p-5">
                    <div className="relative shrink-0">
                      <div
                        className="grid h-[88px] w-[88px] place-items-center rounded-2xl px-2 text-center text-[13px] font-extrabold uppercase leading-tight sm:h-[96px] sm:w-[96px]"
                        style={{ background: cupom.corLoja, color: corDeTexto(cupom.corLoja) }}
                      >
                        <span className="line-clamp-3 break-words">{cupom.loja}</span>
                      </div>
                      <label
                        className="absolute -left-1.5 -top-1.5 grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-slate-200 bg-white shadow-sm"
                        title="Selecionar para o mini relatório"
                      >
                        <input
                          type="checkbox"
                          checked={selecionado}
                          onChange={() => alternarSelecao(cupom)}
                          className="h-4 w-4 cursor-pointer"
                          aria-label={`Selecionar cupom ${cupom.nomeCupom}`}
                        />
                      </label>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="break-words text-[15px] font-bold uppercase leading-snug text-ink">
                          Cupom {cupom.nomeCupom}
                        </p>
                        {!cupom.ativo ? (
                          <SeloStatus tom="cinza">Arquivado</SeloStatus>
                        ) : expirado ? (
                          <SeloStatus tom="ambar">Vencido</SeloStatus>
                        ) : (
                          <SeloStatus tom="verde">Ativo</SeloStatus>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm text-ink/55">
                        {cupom.loja}
                        {cupom.descricao ? ` · ${cupom.descricao}` : ""}
                      </p>
                      <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink/60">
                        Postado em: {formatarDataPublicacao(cupom.publicadoEm)}
                      </p>
                      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
                        <span className="text-lg font-bold text-ink">{beneficio ?? "Desconto"}</span>
                        <span className="text-sm text-ink/55">
                          {cupom.validade ? `até ${formatarValidadeCupom(cupom.validade)}` : "sem validade"}
                        </span>
                      </p>
                      {cupom.relampago && (
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                          <Zap aria-hidden="true" size={12} /> Relâmpago
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-auto grid grid-cols-6 gap-2 border-t border-slate-100 p-3 sm:p-4">
                    <BotaoAcao Icone={Pencil} label="Editar" href={`/admin/cupons/${cupom.id}/editar`} className="col-span-2" />
                    <BotaoAcao Icone={Copy} label="Duplicar" onClick={() => void aoDuplicar(cupom)} disabled={executando} className="col-span-2" title="Cria uma cópia desativada e abre para editar" />
                    {cupom.ativo && !expirado ? (
                      <BotaoAcao Icone={CircleX} label="Expirar" onClick={() => mudarSituacao(cupom, "vencer")} disabled={executando} className="col-span-2" />
                    ) : (
                      <BotaoAcao Icone={RotateCcw} label="Reativar" destaque onClick={() => mudarSituacao(cupom, "reativar")} disabled={executando} className="col-span-2" />
                    )}
                    <BotaoAcao
                      Icone={Archive}
                      label={cupom.ativo ? "Arquivar" : "Arquivado"}
                      onClick={() => mudarSituacao(cupom, "arquivar")}
                      disabled={executando || !cupom.ativo}
                      className="col-span-2"
                    />
                    <BotaoAcao
                      Icone={ExternalLink}
                      label="Abrir loja"
                      onClick={() => link && window.open(link, "_blank", "noopener,noreferrer")}
                      disabled={!link}
                      title={link ? undefined : "Este cupom não tem link cadastrado"}
                      className="col-span-2"
                    />
                    <BotaoAcao Icone={ClipboardCopy} label="Copiar texto" onClick={() => void copiarCupom(cupom)} className="col-span-2" />
                    <BotaoAcao Icone={Share2} label="Compartilhar" onClick={() => void compartilharCupom(cupom)} className="col-span-3" />
                    <BotaoAcao Icone={Trash2} label="Excluir" perigo onClick={() => aoExcluir(cupom)} disabled={executando} className="col-span-3" />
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
        href="/admin/cupons/novo"
        aria-label="Novo cupom"
        className="fixed bottom-5 right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-[#35215d] text-white shadow-lg shadow-black/20 transition hover:bg-[#4a2f7f] sm:hidden"
      >
        <Plus aria-hidden="true" size={26} />
      </Link>

      {aviso && (
        <p role="status" className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#221333] px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {aviso}
        </p>
      )}
    </div>
  );
}
