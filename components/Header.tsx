"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Container from "./Container";
import ThemeToggle from "./ThemeToggle";
import { Heart, History, House, LayoutGrid, Ticket, type LucideIcon } from "lucide-react";

// Mesmos ícones de traço do menu inferior (mobile), para o topo ficar no mesmo padrão.
const ITENS_MENU: { href: string; label: string; Icone: LucideIcon; ativo: (pathname: string) => boolean }[] = [
  { href: "/", label: "Início", Icone: House, ativo: () => false },
  {
    href: "/categorias",
    label: "Categorias",
    Icone: LayoutGrid,
    ativo: (p) => p === "/categorias" || p.startsWith("/categoria/"),
  },
  { href: "/cupons", label: "Cupons", Icone: Ticket, ativo: (p) => p === "/cupons" },
  { href: "/favoritos", label: "Favoritos", Icone: Heart, ativo: (p) => p === "/favoritos" },
  { href: "/perdeu", label: "Já perdeu?", Icone: History, ativo: (p) => p === "/perdeu" },
];

function CampoBusca({ className }: { className: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const buscaNaUrl = params.get("busca") ?? "";
  const [texto, setTexto] = useState(buscaNaUrl);

  // Ao trocar de página ou limpar a URL, não deixar uma busca antiga no campo.
  useEffect(() => {
    setTexto(buscaNaUrl);
  }, [buscaNaUrl, pathname]);

  function aoBuscar(evento: React.FormEvent) {
    evento.preventDefault();
    const query = texto.trim();
    // Na área de cupons, busca apenas cupons; nas demais, busca global.
    const destino = pathname === "/cupons" ? "/cupons" : "/";
    router.push(query ? `${destino}?busca=${encodeURIComponent(query)}` : destino);
  }

  return (
    <form onSubmit={aoBuscar} className={className}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-text-muted">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Buscar produtos, lojas ou cupons"
        aria-label="Buscar produtos, lojas ou cupons"
        className="w-full bg-transparent text-sm text-text outline-none placeholder:text-text-muted/80 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="site-header sticky top-[var(--app-top-prompt-height,0px)] z-20 md:top-0">
      <Container className="px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.png"
              alt="Achado do Alê"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-line/10 sm:h-9 sm:w-9"
            />
            <span className="whitespace-nowrap font-display text-base font-bold tracking-tight text-text sm:text-lg">
              Achado<span className="text-gold"> do Alê</span>
            </span>
          </Link>

          <Suspense fallback={<div className="hidden flex-1 md:block" />}>
            <CampoBusca className="search-field hidden h-10 flex-1 items-center gap-2.5 rounded-full px-4 md:flex md:max-w-sm lg:max-w-md" />
          </Suspense>

          <nav className="hidden items-center gap-5 text-sm font-medium text-text-muted md:flex lg:gap-4 xl:gap-6">
            {ITENS_MENU.map(({ href, label, Icone, ativo }) => {
              const estaAtivo = ativo(pathname);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={estaAtivo ? "page" : undefined}
                  className={`nav-link-modern inline-flex items-center gap-1.5 whitespace-nowrap ${estaAtivo ? "nav-link-active" : ""}`}
                >
                  <Icone aria-hidden="true" size={16} strokeWidth={estaAtivo ? 2.2 : 1.85} className="hidden shrink-0 lg:block" />
                  {label}
                </Link>
              );
            })}
            <a
              href="/grupo/site-topo"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-modern rounded-full bg-gold px-4 py-2 font-semibold text-on-gold hover:bg-gold-light"
            >
              Entrar no canal
            </a>
            <ThemeToggle />
          </nav>
          <ThemeToggle className="md:hidden" />
        </div>

        <Suspense fallback={<div className="mt-3 h-11 md:hidden" />}>
          <CampoBusca className="search-field mt-2.5 flex h-10 items-center gap-2.5 rounded-full px-4 sm:mt-3 md:hidden" />
        </Suspense>

        <div className="mt-2 flex gap-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden">
          <Link
            href="/#ofertas"
            className="chip shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold"
          >
            Ofertas de agora
          </Link>
          <Link
            href="/perdeu"
            className="chip shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold"
          >
            Já perdeu?
          </Link>
        </div>
      </Container>
    </header>
  );
}
