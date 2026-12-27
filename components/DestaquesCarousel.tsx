"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import type { Oferta } from "@/lib/types";
import { percentualDesconto } from "@/lib/maiores-descontos";
import EtiquetaPreco from "./EtiquetaPreco";
import { precoEmReais } from "./Preco";
import { LIMITE_DESTAQUES_IMPERDIVEIS } from "@/lib/oferta-status";

const INTERVALO_SLIDE = 7000;
const DURACAO_TRANSICAO = 260;
const MAXIMO_CARDS = LIMITE_DESTAQUES_IMPERDIVEIS;
type Direcao = 1 | -1;
type SlideSnapshot = { oferta: Oferta; posicao: number; eraDestaque: boolean };
type TransicaoSlide = { origem: SlideSnapshot; destino: SlideSnapshot; direcao: Direcao };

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
  if (tamanho > 150) return "text-[15px] leading-snug sm:text-base";
  if (tamanho > 100) return "text-[17px] leading-snug sm:text-lg";
  return "text-xl leading-tight sm:text-[26px]";
}

function SlideCard({oferta, posicao, eraDestaque, agora, saindo = false, balancar = false}: {oferta: Oferta; posicao: number; eraDestaque: boolean; agora: number; saindo?: boolean; balancar?: boolean}) {
  const vencimento = eraDestaque ? timestampBrasilia(oferta.destaqueAte) : fimDaValidade(oferta.validadePromocao);
  const temCronometro = Number.isFinite(vencimento) && (agora === 0 || vencimento > agora);
  const preco = oferta.precoPix ?? oferta.precoAtual;
  const desconto = percentualDesconto(oferta);
  const foco = saindo ? -1 : undefined;
  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col px-4 sm:grid sm:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] sm:gap-7 sm:px-0">
      <Link
        href={`/oferta/${oferta.slug}`}
        prefetch={false}
        className="group flex h-[230px] min-w-0 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-4 pb-14 sm:h-full sm:p-6"
        aria-label={`Ver oferta: ${oferta.titulo}`} tabIndex={foco}
      >
        {oferta.imagemPrincipal ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={oferta.imagemPrincipal}
            alt={oferta.titulo}
            loading={posicao === 0 ? "eager" : "lazy"}
            decoding="async"
            className="block h-full max-h-full w-full max-w-full object-contain"
          />
        ) : (
          <ShoppingBag aria-hidden="true" size={56} strokeWidth={1.5} className="text-text-muted" />
        )}
      </Link>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <p className="order-2 mt-3 flex shrink-0 flex-wrap items-center gap-x-3 text-[15px] text-text-muted sm:order-none sm:mt-0">
          <b className="font-bold text-text">{eraDestaque ? "Oferta imperdível" : "Achado recente"}</b>
          {temCronometro ? (
            <span role="timer" aria-label="Tempo restante da oferta">
              termina em <b className="font-bold tabular-nums text-text">{agora ? textoCronometro(vencimento - agora) : "--:--:--"}</b>
            </span>
          ) : null}
        </p>
        <h2 className={`titulo-destaque order-3 mt-2 min-h-0 overflow-y-auto break-words font-bold text-text sm:order-none sm:mt-3 ${classeTamanhoTitulo(oferta.titulo)}`}>{oferta.titulo}</h2>
        <p className="order-4 mt-1.5 shrink-0 truncate text-[15px] text-text-muted sm:order-none sm:mt-2">{oferta.loja}</p>

        {/* No celular a etiqueta sobe para cima da foto; no computador ela avança sobre a borda dela. */}
        <div className="order-1 -mt-[72px] flex shrink-0 flex-col sm:order-none sm:mt-auto sm:pt-3">
          {preco != null ? (
            <EtiquetaPreco valor={preco} pix={oferta.precoPix != null} balancar={balancar} className="relative -ml-4 self-start sm:order-2 sm:-ml-[88px] sm:max-w-none" />
          ) : (
            <span className="mt-[84px] text-lg font-bold text-text sm:order-2 sm:mt-0">Ver preço na loja</span>
          )}
          {oferta.precoAntigo != null && preco != null && oferta.precoAntigo > preco ? (
            <p className="mt-2.5 text-[15px] text-text-muted sm:order-1 sm:mb-2 sm:mt-0">
              De <s>{precoEmReais(oferta.precoAntigo)}</s>{desconto ? `, ${desconto}% a menos` : ""}
            </p>
          ) : null}
        </div>

        <div className="order-5 mt-auto flex shrink-0 flex-col gap-3 pt-3 sm:order-none sm:mt-0 sm:flex-row sm:flex-wrap sm:items-center sm:pt-5">
          {oferta.cupom ? (
            <span className="selo-cupom max-w-full truncate self-start sm:order-2 sm:self-auto" title={`Cupom de desconto: ${oferta.cupom}`}>Cupom {oferta.cupom}</span>
          ) : null}
          <Link href={`/oferta/${oferta.slug}`} prefetch={false} tabIndex={foco} className="btn-modern inline-flex h-[50px] w-full shrink-0 items-center justify-center rounded-lg bg-gold px-6 text-base font-bold text-on-gold hover:bg-gold-light sm:w-fit">
            Aproveitar oferta
          </Link>
        </div>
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
  const [trocou, setTrocou] = useState(false);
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
    setTrocou(true);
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
      <div className="relative min-w-0">
        {oferta ? (
          <>
            <div className="relative isolate -mx-4 h-[500px] min-w-0 overflow-hidden sm:mx-0 sm:h-[400px]" aria-live="off">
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
                  <SlideCard oferta={oferta} posicao={posicao} eraDestaque={ehDestaque(oferta)} agora={agora} balancar={trocou} />
                </div>
              )}
            </div>

            {total > 1 && (
              <div className="mt-3 flex items-center gap-2 sm:mt-4">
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
                <span className="mx-1 shrink-0 text-sm tabular-nums text-text-muted">{(transicao ? transicao.destino.posicao : posicao) + 1} de {total}</span>
                <button type="button" onClick={anterior} aria-label="Oferta anterior" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line/[0.12] text-text-muted transition hover:border-line/25 hover:text-text"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg></button>
                <button type="button" onClick={proximo} aria-label="Próxima oferta" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line/[0.12] text-text-muted transition hover:border-line/25 hover:text-text"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg></button>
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
