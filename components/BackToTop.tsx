"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function BackToTop() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  const isAdmin = pathname.startsWith("/admin");
  const isPublicTarget =
    pathname === "/" ||
    /^\/(oferta|p|cupons|categoria|categorias)(\/|$)/.test(pathname);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 320);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, [pathname]);

  if ((!isAdmin && !isPublicTarget) || !visible) return null;

  return (
    <button
      type="button"
      aria-label="Voltar ao topo da página"
      title="Voltar ao topo"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={
        isAdmin
          ? "botao-surge fixed bottom-5 right-5 z-[100] flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/70 bg-white/95 text-amber-700 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          : "back-to-top-public botao-surge group fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-5 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-line/15 bg-card text-text shadow-[0_6px_20px_rgb(0_0_0/0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:border-gold/50 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 sm:bottom-7 sm:right-7"
      }
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className={isAdmin ? "h-5 w-5" : "h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5"}
      >
        <path
          d="M12 19V5m-7 7 7-7 7 7"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
