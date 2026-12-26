"use client";

import { ShoppingBag, Store } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import type { Oferta } from "@/lib/types";
import { LIMITE_DESTAQUES_IMPERDIVEIS } from "@/lib/oferta-status";

const INTERVALO_SLIDE = 7000;
const DURACAO_TRANSICAO = 260;
const MAXIMO_CARDS = LIMITE_DESTAQUES_IMPERDIVEIS;
type Direcao = 1 | -1;
type SlideSnapshot = { oferta: Oferta; posicao: number; eraDestaque: boolean };
type TransicaoSlide = { origem: SlideSnapshot; destino: SlideSnapshot; direcao: Direcao };

function precoEmReais(valor: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor);
}

// O repositório converte destaqueAte em horário local de Brasília, sem fuso.
function timestampBrasilia(valor?: string) {
  if (!valor) return NaN;
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(valor)) return new Date(valor).getTime();
  const data = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? `${valor}:00` : valor;
  return new Date(`${data}-03:00`).getTime();
}

function fimDaValidade(valor?: string) {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor.slice(0, 10))) return NaN;
  return new Date(`${valor.slice(0, 10)}T23:59:59-03:00`).getTime();
}

function textoCronometro(restanteMs: number) {
  const segundos = Math.max(0, Math.floor(restanteMs / 1000));
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const seg = segundos % 60;
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

// O título aparece inteiro: nomes longos ganham uma fonte um pouco menor
// para caber no card sem cortar no meio da linha.
function classeTamanhoTitulo(titulo: string) {
  const tamanho = titulo.length;
  if (tamanho > 150) return "text-[13px] leading-snug sm:text-sm";
  if (tamanho > 100) return "text-sm leading-snug sm:text-base";
  return "text-base leading-[1.4] sm:text-lg";
}

function SlideCard({oferta, posicao, eraDestaque, agora, saindo = false}: {oferta: Oferta; posicao: number; eraDestaque: boolean; agora: number; saindo?: boolean}) {
  const vencimentoDestaque = eraDestaque ? timestampBrasilia(oferta.destaqueAte) : NaN;
  const vencimentoRecente = !eraDestaque ? fimDaValidade(oferta.validadePromocao) : NaN;
  const vencimento = eraDestaque ? vencimentoDestaque : vencimentoRecente;
  const temCronometro = Number.isFinite(vencimento) && (agora === 0 || vencimento > agora);
  const preco = oferta.precoPix ?? oferta.precoAtual;
  return (
  <div className="grid h-full min-h-0 w-full min-w-0 grid-cols-1 grid-rows-[165px_minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:grid-rows-1 sm:gap-5 lg:gap-6">
              <Link
                href={`/oferta/${oferta.slug}`}
                className="group relative flex h-full min-h-0 min-w-0 items-center justify-center overflow-hidden rounded-xl bg-white p-3 ring-1 ring-line/[0.12] sm:p-5"
                aria-label={`Ver oferta: ${oferta.titulo}`} tabIndex={saindo ? -1 : undefined}
              >
                {oferta.imagemPrincipal ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={oferta.imagemPrincipal}
                    alt={oferta.titulo}
                    loading={posicao === 0 ? "eager" : "lazy"}
                    decoding="async"
                    className="block h-full max-h-full w-full max-w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <ShoppingBag aria-hidden="true" size={56} strokeWidth={1.5} className="text-text-muted" />
                )}
              </Link>

              <div className="grid h-full min-h-0 min-w-0 grid-rows-[26px_40px_18px_minmax(0,1fr)_auto_auto_42px] gap-y-2 overflow-hidden py-1">
                <p className="flex min-w-0 items-center">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ${eraDestaque ? "bg-gold/15 text-gold-light" : "bg-trust/[0.12] text-trust"}`}>
                    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${eraDestaque ? "bg-gold" : "bg-trust"}`} />
                    {eraDestaque ? "Oferta imperdível" : "Achado recente"}
                  </span>
                </p>
                {temCronometro ? (
                  <div className="flex min-h-[44px] min-w-0 flex-wrap items-center gap-x-2 gap-y-1 overflow-visible py-0.5">
                    <span className="shrink-0 text-xs text-text-muted sm:text-sm">Termina em</span>
                    <span className="shrink-0 rounded-md border border-line/10 bg-line/[0.04] px-2 py-1 font-mono text-sm font-semibold leading-normal tabular-nums tracking-wide text-text sm:text-base" role="timer" aria-label="Tempo restante da oferta">
                      {agora ? textoCronometro(vencimento - agora) : "--:--:--"}
                    </span>
                  </div>
                ) : (
                  <p className="line-clamp-2 self-center text-xs text-text-muted sm:text-sm">{eraDestaque ? "Atualizando as ofertas disponíveis..." : "Um dos achados mais recentes do site"}</p>
                )}
                <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-text-muted"><Store aria-hidden="true" size={14} strokeWidth={1.75} className="shrink-0" /><span className="truncate">{oferta.loja}</span></p>
                <h2 className={`titulo-destaque h-full min-w-0 overflow-y-auto break-words font-semibold text-text ${classeTamanhoTitulo(oferta.titulo)}`}>{oferta.titulo}</h2>

                <div className="flex h-full min-w-0 flex-wrap content-start items-baseline gap-x-3 gap-y-1 overflow-hidden pt-1">
                  {oferta.precoAntigo != null && (
                    <span className="shrink-0 text-xs text-text-muted line-through sm:text-sm">{precoEmReais(oferta.precoAntigo)}</span>
                  )}
                  {preco != null ? (
                    <span className="break-words font-display text-2xl font-bold leading-tight tabular-nums text-text sm:text-3xl lg:text-[2.1rem]">
                      {precoEmReais(preco)}
                      {oferta.precoPix != null && <span className="ml-1.5 whitespace-nowrap font-sans text-[11px] font-semibold text-trust sm:text-xs">no Pix</span>}
                    </span>
                  ) : (
                    <span className="text-base font-semibold text-text">Consulte o preço</span>
                  )}
                </div>

                <div className="flex min-h-[40px] min-w-0 items-start overflow-hidden pt-1">
                  {oferta.cupom ? (
                    <span className="block max-w-full truncate rounded-md border border-dashed border-gold/45 bg-gold/[0.07] px-2.5 py-1.5 text-[11px] font-semibold text-gold-light sm:text-xs" title={`Cupom de desconto: ${oferta.cupom}`}>Cupom <span className="font-mono font-bold">{oferta.cupom}</span></span>
                  ) : <span aria-hidden="true" className="block h-full" />}
                </div>

                <Link href={`/oferta/${oferta.slug}`} tabIndex={saindo ? -1 : undefined} className="btn-modern inline-flex h-full w-full items-center justify-center self-end rounded-full bg-gold px-3 text-center text-xs font-semibold text-on-gold hover:bg-gold-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold sm:w-fit sm:px-6 sm:text-sm">
                  Aproveitar oferta <span className="ml-2" aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
  );
}

export default function DestaquesCarousel({
  destaques,
  recentes,
}: {
  destaques: Oferta[];
  recentes: Oferta[];
}) {
  const [agora, setAgora] = useState(0);
  const [indice, setIndice] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [transicao, setTransicao] = useState<TransicaoSlide | null>(null);
  const transicaoRef = useRef<TransicaoSlide | null>(null);
  const transicaoAtiva = useRef(false);
  const timerTransicao = useRef<number | null>(null);

  // Atualiza o relógio no cliente, evitando desencontro de hidratação no servidor.
  useEffect(() => {
    const atualizar = () => setAgora(Date.now());
    atualizar();
    const temporizador = window.setInterval(atualizar, 1000);
    return () => window.clearInterval(temporizador);
  }, []);

  const destaquesVigentes = destaques
    .filter((item) => {
      const validade = timestampBrasilia(item.destaqueAte);
      return item.destaqueImperdivel && Number.isFinite(validade) && (agora === 0 || validade > agora);
    })
    .slice(0, MAXIMO_CARDS);
  // Imperdíveis vigentes ficam fixos na frente; o resto dos 10 cards é completado
  // com as ofertas mais recentes que ainda não estão no carrossel.
  const idsDestaque = new Set(destaquesVigentes.map((item) => item.id));
  const slides = [
    ...destaquesVigentes,
    ...recentes.filter((item) => !idsDestaque.has(item.id)),
  ].slice(0, MAXIMO_CARDS);
  const ehDestaque = (item: Oferta | undefined) => Boolean(item && idsDestaque.has(item.id));
  const total = slides.length;
  const posicao = total > 0 ? indice % total : 0;
  const oferta = slides[posicao];

  const atualRef = useRef({ slides, posicao, idsDestaque });
  atualRef.current = { slides, posicao, idsDestaque };

  const finalizarTransicao = useCallback(() => {
    const movimento = transicaoRef.current;
    if (!movimento) return;
    transicaoRef.current = null;
    transicaoAtiva.current = false;
    if (timerTransicao.current !== null) {
      window.clearTimeout(timerTransicao.current);
      timerTransicao.current = null;
    }
    // Atualiza o card ativo e remove a trilha em uma única renderização:
    // nenhum frame intermediário vazio e nenhuma mudança na altura do card.
    setIndice(movimento.destino.posicao);
    setTransicao(null);
  }, []);

  const navegar = useCallback((destino: number, sentido: Direcao) => {
    const atual = atualRef.current;
    const quantidade = atual.slides.length;
    if (quantidade < 2 || transicaoAtiva.current) return;
    const proximoIndice = ((destino % quantidade) + quantidade) % quantidade;
    if (proximoIndice === atual.posicao) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setIndice(proximoIndice);
      return;
    }
    const movimento: TransicaoSlide = {
      origem: { oferta: atual.slides[atual.posicao], posicao: atual.posicao, eraDestaque: atual.idsDestaque.has(atual.slides[atual.posicao]?.id ?? "") },
      destino: { oferta: atual.slides[proximoIndice], posicao: proximoIndice, eraDestaque: atual.idsDestaque.has(atual.slides[proximoIndice]?.id ?? "") },
      direcao: sentido,
    };
    transicaoAtiva.current = true;
    transicaoRef.current = movimento;
    setTransicao(movimento);
    // Segurança para abas em segundo plano que não emitirem animationend.
    timerTransicao.current = window.setTimeout(finalizarTransicao, DURACAO_TRANSICAO + 160);
  }, [finalizarTransicao]);

  useEffect(() => () => {
    if (timerTransicao.current !== null) window.clearTimeout(timerTransicao.current);
  }, []);

  // A barra de progresso comanda o autoplay (ver onAnimationEnd abaixo), então
  // pausa e retomada ficam sincronizadas. Com movimento reduzido não há barra
  // animada, e o intervalo simples assume.
  useEffect(() => {
    if (total < 2 || pausado) return;
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => { if (document.visibilityState !== "hidden") navegar(atualRef.current.posicao + 1, 1); }, INTERVALO_SLIDE);
    return () => window.clearInterval(timer);
  }, [total, pausado, navegar]);
  const proximo = () => navegar(atualRef.current.posicao + 1, 1);
  const anterior = () => navegar(atualRef.current.posicao - 1, -1);

  return (
    <div
      className="relative w-full min-w-0"
      aria-label="Carrossel de ofertas em destaque"
      aria-roledescription="carrossel"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocusCapture={() => setPausado(true)}
      onBlurCapture={(evento: FocusEvent<HTMLDivElement>) => {
        if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) setPausado(false);
      }}
    >
      <div className="surface-panel relative min-w-0 rounded-2xl p-3 sm:p-5">
        {oferta ? (
          <>
            <div className="relative isolate h-[500px] min-w-0 overflow-hidden rounded-xl sm:h-[360px] lg:h-[370px]" aria-live="off">
              {transicao ? (
                <div
                  key={`slide-${transicao.origem.oferta.id}-${transicao.destino.oferta.id}-${transicao.direcao}`}
                  className={`flex h-full w-[200%] will-change-transform ${transicao.direcao === 1 ? "ale-trilho-proximo" : "ale-trilho-anterior"}`}
                  onAnimationEnd={(evento) => {
                    if (evento.target === evento.currentTarget) finalizarTransicao();
                  }}
                >
                  {transicao.direcao === 1 ? (
                    <>
                      <div className="h-full w-1/2 min-w-0 shrink-0" aria-hidden="true">
                        <SlideCard {...transicao.origem} agora={agora} saindo />
                      </div>
                      <div className="h-full w-1/2 min-w-0 shrink-0">
                        <SlideCard {...transicao.destino} agora={agora} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="h-full w-1/2 min-w-0 shrink-0">
                        <SlideCard {...transicao.destino} agora={agora} />
                      </div>
                      <div className="h-full w-1/2 min-w-0 shrink-0" aria-hidden="true">
                        <SlideCard {...transicao.origem} agora={agora} saindo />
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="h-full w-full">
                  <SlideCard oferta={oferta} posicao={posicao} eraDestaque={ehDestaque(oferta)} agora={agora} />
                </div>
              )}
            </div>

            {total > 1 && (
              <div className="mt-4 flex items-center gap-3 border-t border-line/10 pt-4">
                <div className="flex flex-1 items-center gap-1.5" aria-label={`${transicao ? transicao.destino.posicao + 1 : posicao + 1} de ${total} ofertas`}>
                  {slides.map((item, i) => (
                    <button key={item.id} type="button" onClick={() => navegar(i, i >= posicao ? 1 : -1)} aria-label={`Ver oferta ${i + 1}`} aria-current={(transicao ? transicao.destino.posicao : posicao) === i ? "true" : undefined} className="group relative h-6 flex-1 max-w-16">
                      <span className="absolute inset-x-0 top-1/2 block h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-line/15 transition-colors group-hover:bg-line/25">
                        {i < posicao ? <span className="absolute inset-0 bg-gold/60" /> : null}
                        {i === posicao && !transicao ? (
                          <span key={`p-${posicao}-${item.id}`} className="slide-progress absolute inset-0 bg-gold" data-pausado={pausado ? "true" : "false"} style={{ animationDuration: `${INTERVALO_SLIDE}ms` }} onAnimationEnd={proximo} />
                        ) : null}
                      </span>
                    </button>
                  ))}
                </div>
                <span className="shrink-0 text-xs tabular-nums text-text-muted">{(transicao ? transicao.destino.posicao : posicao) + 1}/{total}</span>
                <button type="button" onClick={anterior} aria-label="Oferta anterior" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line/[0.12] text-text-muted transition hover:border-line/25 hover:text-text"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg></button>
                <button type="button" onClick={proximo} aria-label="Próxima oferta" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line/[0.12] text-text-muted transition hover:border-line/25 hover:text-text"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg></button>
              </div>
            )}
          </>
        ) : (
          <div className="flex min-h-[260px] flex-col items-center justify-center p-6 text-center">
            <h2 className="font-display text-xl font-bold text-text">Em breve, novos achados</h2>
            <p className="mt-2 text-sm text-text-muted">Assim que uma oferta for publicada, ela aparecerá aqui.</p>
          </div>
        )}
      </div>
      <style jsx global>{`
        /* Dois cards ocupam a mesma trilha horizontal: movimento real, sem fade ou zoom. */
        @keyframes ale-trilho-proximo {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes ale-trilho-anterior {
          from { transform: translate3d(-50%, 0, 0); }
          to { transform: translate3d(0, 0, 0); }
        }
        .ale-trilho-proximo {
          animation: ale-trilho-proximo 260ms cubic-bezier(.2,.75,.3,1) both;
        }
        .ale-trilho-anterior {
          animation: ale-trilho-anterior 260ms cubic-bezier(.2,.75,.3,1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .ale-trilho-proximo, .ale-trilho-anterior { animation: none !important; }
        }
      `}</style>
    </div>
  );
}
