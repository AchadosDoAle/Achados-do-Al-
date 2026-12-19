"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// useLayoutEffect no navegador (roda antes da pintura, sem "piscar" a página
// nova) e useEffect no servidor, onde useLayoutEffect só gera aviso.
const useEfeitoAntesDaPintura = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Deixa a troca de página suave, sem bibliotecas:
 * 1. Uma barra fina no topo aparece assim que um link interno é clicado, para
 *    a pessoa saber que a página está carregando (só aparece se demorar).
 * 2. Quando a página nova chega, o conteúdo entra com um fade curto. O topo
 *    (header) e a barra de navegação de baixo ficam parados.
 * Tudo é CSS no compositor (opacity/transform); com "reduzir movimento"
 * ligado, o CSS global zera as durações.
 */
export default function TransicaoDePaginas() {
  const pathname = usePathname();
  const primeiraRota = useRef(true);
  const [progresso, setProgresso] = useState(0);
  const [visivel, setVisivel] = useState(false);
  const carregando = useRef(false);
  const timers = useRef<number[]>([]);

  function limparTimers() {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }

  function agendar(fn: () => void, ms: number) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function avancar() {
    if (!carregando.current) return;
    // Anda rápido no começo e cada vez mais devagar, sem nunca chegar ao fim.
    setProgresso((p) => Math.min(0.92, p + (0.92 - p) * 0.18));
    agendar(avancar, 280);
  }

  function iniciar() {
    if (carregando.current) return;
    carregando.current = true;
    limparTimers();
    setProgresso(0.08);
    // Navegações instantâneas (páginas já pré-carregadas) não mostram a barra.
    agendar(() => setVisivel(true), 120);
    agendar(avancar, 140);
    // Segurança: se a navegação for cancelada, a barra some sozinha.
    agendar(concluir, 12000);
  }

  function concluir() {
    carregando.current = false;
    limparTimers();
    setProgresso(1);
    agendar(() => setVisivel(false), 220);
    agendar(() => setProgresso(0), 520);
  }

  // Clique em link interno que muda de página => começa a barra.
  useEffect(() => {
    function aoClicar(evento: MouseEvent) {
      if (evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      const alvo = evento.target as Element | null;
      const link = alvo?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;

      let destino: URL;
      try {
        destino = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (destino.origin !== window.location.origin) return;
      if (destino.pathname === window.location.pathname) return;
      // Rotas que redirecionam para lojas/APIs não trocam de página aqui.
      if (/^\/(api|r|rc|p|c|grupo)(\/|$)/.test(destino.pathname)) return;

      iniciar();
    }

    window.addEventListener("click", aoClicar);
    return () => {
      window.removeEventListener("click", aoClicar);
      limparTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Página nova montada => fecha a barra e anima a entrada do conteúdo.
  useEfeitoAntesDaPintura(() => {
    if (primeiraRota.current) {
      primeiraRota.current = false;
      return;
    }
    if (carregando.current) concluir();

    const raiz = document.documentElement;
    raiz.classList.remove("rota-entrando");
    // Força o navegador a reiniciar a animação mesmo em cliques seguidos.
    void raiz.offsetWidth;
    raiz.classList.add("rota-entrando");
    const id = window.setTimeout(() => raiz.classList.remove("rota-entrando"), 600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="barra-navegacao"
      data-visivel={visivel ? "true" : "false"}
      style={{ transform: `scaleX(${progresso})` }}
    />
  );
}
