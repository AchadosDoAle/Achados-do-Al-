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
          ? "fixed bottom-5 right-5 z-[100] flex h-10 w-10 items-center justify-center rounded-full border border-amber-300/70 bg-white/95 text-amber-700 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
          : "back-to-top-public group fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-5 z-20 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-500/50 bg-gradient-to-br from-slate-700 via-[#142b49] to-[#071426] text-white shadow-[0_0_18px_rgba(245,158,11,0.24),0_5px_18px_rgba(2,8,23,0.5)] transition-all duration-300 hover:-translate-y-1 hover:scale-105 hover:border-amber-300/50 hover:shadow-[0_0_12px_rgba(251,191,36,0.55),0_0_30px_rgba(249,115,22,0.3),0_8px_22px_rgba(2,8,23,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 sm:bottom-7 sm:right-7 sm:h-13 sm:w-13"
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
