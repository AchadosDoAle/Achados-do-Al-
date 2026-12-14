"use client";

import { useEffect, useState } from "react";
import type { MouseEvent } from "react";
import { flushSync } from "react-dom";

type Tema = "light" | "dark";

function temaAtual(): Tema {
  if (typeof document === "undefined") return "dark";
  return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
}

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [tema, setTema] = useState<Tema>("dark");
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    setTema(temaAtual());
    setPronto(true);
  }, []);

  function alternar(evento: MouseEvent<HTMLButtonElement>) {
    const proximo: Tema = tema === "light" ? "dark" : "light";
    const raiz = document.documentElement;

    const aplicar = () => {
      raiz.setAttribute("data-theme", proximo);
      try {
        localStorage.setItem("ale-tema", proximo);
      } catch {
        /* navegação privada: segue sem salvar */
      }
      flushSync(() => setTema(proximo));
    };

    type DocumentoComTransicao = Document & {
      startViewTransition?: (atualizar: () => void) => { ready: Promise<void> };
    };
    const doc = document as DocumentoComTransicao;
    const reduzirMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    // Navegadores sem View Transitions (ou com movimento reduzido) trocam na hora.
    if (!doc.startViewTransition || reduzirMovimento) {
      aplicar();
      return;
    }

    const caixa = evento.currentTarget.getBoundingClientRect();
    const x = caixa.left + caixa.width / 2;
    const y = caixa.top + caixa.height / 2;
    const raio = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    const transicao = doc.startViewTransition(aplicar);
    transicao.ready
      .then(() => {
        raiz.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
          {
            duration: 520,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {
        /* transição interrompida: o tema já foi aplicado */
      });
  }

  const claro = tema === "light";
  const rotulo = claro ? "Ativar tema escuro" : "Ativar tema claro";

  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={rotulo}
      title={rotulo}
      className={`theme-toggle relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line/10 text-text-muted hover:border-line/20 hover:text-text ${className}`}
    >
      <span className={`theme-toggle-icon ${pronto ? "" : "opacity-0"}`} data-visivel={!claro}>
        {/* Lua */}
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
        </svg>
      </span>
      <span className={`theme-toggle-icon ${pronto ? "" : "opacity-0"}`} data-visivel={claro}>
        {/* Sol */}
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </svg>
      </span>
    </button>
  );
}
