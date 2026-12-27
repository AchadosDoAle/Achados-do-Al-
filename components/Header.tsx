"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Container from "./Container";
import ThemeToggle from "./ThemeToggle";

const ITENS_MENU: { href: string; label: string; ativo: (pathname: string) => boolean }[] = [
  { href: "/", label: "Início", ativo: () => false },
  {
    href: "/categorias",
    label: "Categorias",
   
    ativo: (p) => p === "/categorias" || p.startsWith("/categoria/"),
  },
  { href: "/cupons", label: "Cupons", ativo: (p) => p === "/cupons" },
  { href: "/favoritos", label: "Favoritos", ativo: (p) => p === "/favoritos" },
  { href: "/perdeu", label: "Já perdeu?", ativo: (p) => p === "/perdeu" },
];

const BUSCA_COMPUTADOR = "search-field hidden h-[50px] flex-1 items-center gap-2.5 rounded-lg px-4 md:flex";
const BUSCA_CELULAR = "search-field mt-2 flex h-[46px] items-center gap-2.5 rounded-lg px-3.5 md:hidden";

/** O campo em si. Sem as funções, é a reserva mostrada até o navegador ler a busca do endereço. */
function CampoBuscaVisual({
  className,
  texto = "",
  aoDigitar,
  aoBuscar,
}: {
  className: string;
  texto?: string;
  aoDigitar?: (texto: string) => void;
  aoBuscar?: (evento: React.FormEvent) => void;
}) {
  return (
    <form action="/" onSubmit={aoBuscar} className={className}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-text-muted">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        name="busca"
        {...(aoDigitar ? { value: texto } : { defaultValue: "" })}
        onChange={aoDigitar ? (e) => aoDigitar(e.target.value) : undefined}
        placeholder="Buscar produtos, lojas ou cupons"
        aria-label="Buscar produtos, lojas ou cupons"
        className="w-full min-w-0 bg-transparent text-base md:text-[15px] text-text outline-none placeholder:text-text-muted/80 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}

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

  return <CampoBuscaVisual className={className} texto={texto} aoDigitar={setTexto} aoBuscar={aoBuscar} />;
}

export default function Header() {
  const pathname = usePathname();

  return (
    <>
      <header className="site-header sticky top-[var(--app-top-prompt-height,0px)] z-20 border-b border-line/10 md:top-0 md:border-b-0">
        <Container className="px-4 py-2.5 md:px-5 md:pb-2 md:pt-3.5">
          <div className="flex items-center gap-2 md:gap-7">
            <Link href="/" prefetch={false} className="flex min-w-0 shrink-0 items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icon.png"
                alt=""
                className="h-9 w-9 rounded-lg object-cover ring-1 ring-line/10 md:h-11 md:w-11"
              />
              <span className="whitespace-nowrap font-display text-lg font-bold text-text md:text-xl">
                Achado do Alê
              </span>
            </Link>

            <Suspense fallback={<CampoBuscaVisual className={BUSCA_COMPUTADOR} />}>
              <CampoBusca className={BUSCA_COMPUTADOR} />
            </Suspense>

            <a
              href="/grupo/site-topo"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-modern hidden h-[50px] shrink-0 items-center rounded-lg bg-gold px-5 text-[15px] font-bold text-on-gold hover:bg-gold-light md:inline-flex"
            >
              Entrar no canal
            </a>

            <Link href="/perdeu" prefetch={false} className="ml-auto flex min-h-11 items-center whitespace-nowrap text-sm font-semibold text-text md:hidden">
              Já perdeu?
            </Link>
            <ThemeToggle />
          </div>

          <Suspense fallback={<CampoBuscaVisual className={BUSCA_CELULAR} />}>
            <CampoBusca className={BUSCA_CELULAR} />
          </Suspense>
        </Container>
      </header>

      {/* Fora do cabeçalho fixo: ao rolar, só a busca acompanha a página. */}
      <nav aria-label="Seções do site" className="hidden border-b border-line/10 md:block">
        <Container className="flex gap-8 px-5 text-[15px]">
          {ITENS_MENU.map(({ href, label, ativo }) => {
            const estaAtivo = ativo(pathname);
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                aria-current={estaAtivo ? "page" : undefined}
                className={`flex min-h-11 items-center border-b-[3px] pt-[3px] transition-colors ${
                  estaAtivo
                    ? "border-gold font-bold text-text"
                    : "border-transparent font-medium text-text-muted hover:text-text"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </Container>
      </nav>
    </>
  );
}
