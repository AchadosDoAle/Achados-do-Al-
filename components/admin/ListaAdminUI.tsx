"use client";

import Link from "next/link";
import { ReactNode, useState } from "react";
import { ChevronDown, Search, SlidersHorizontal, X, type LucideIcon } from "lucide-react";

/* Peças visuais compartilhadas pelas listas de ofertas e cupons do painel,
   no mesmo padrão do app administrativo: busca, filtros recolhíveis e
   cards com foto, dados principais e grade de ações com ícone. */

type Tom = "verde" | "azul" | "ambar" | "cinza" | "roxo" | "vermelho";

const TONS: Record<Tom, string> = {
  verde: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
  azul: "bg-sky-50 text-sky-700 ring-sky-200/70",
  ambar: "bg-amber-50 text-amber-800 ring-amber-200/80",
  cinza: "bg-slate-100 text-slate-600 ring-slate-200",
  roxo: "bg-violet-50 text-violet-700 ring-violet-200/70",
  vermelho: "bg-rose-50 text-rose-700 ring-rose-200/70",
};

export function SeloStatus({ tom, children }: { tom: Tom; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${TONS[tom]}`}>
      {children}
    </span>
  );
}

type BotaoAcaoProps = {
  Icone: LucideIcon;
  label: string;
  onClick?: () => void;
  href?: string;
  perigo?: boolean;
  destaque?: boolean;
  disabled?: boolean;
  contador?: number;
  className?: string;
  title?: string;
};

export function BotaoAcao({
  Icone,
  label,
  onClick,
  href,
  perigo,
  destaque,
  disabled,
  contador,
  className = "",
  title,
}: BotaoAcaoProps) {
  const estilo = perigo
    ? "border-rose-200 text-rose-600 hover:bg-rose-50"
    : destaque
      ? "border-[#e3c677] bg-[#fdf3d8] text-[#3b2f13] hover:bg-[#f9e8bb]"
      : "border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50";
  const classes = `relative inline-flex min-h-[42px] min-w-0 items-center justify-center gap-1.5 rounded-xl border bg-white px-2 py-2 text-[12.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${estilo} ${className}`;
  const conteudo = (
    <>
      <Icone aria-hidden="true" size={16} strokeWidth={1.8} className="shrink-0" />
      <span className="min-w-0 text-center leading-tight sm:truncate">{label}</span>
      {contador ? (
        <span className="ml-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
          {contador}
        </span>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes} title={title}>
        {conteudo}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={classes} title={title}>
      {conteudo}
    </button>
  );
}

export function CaixaBusca({
  valor,
  onChange,
  onSubmit,
  onLimpar,
  placeholder,
  id,
}: {
  valor: string;
  onChange: (valor: string) => void;
  onSubmit: () => void;
  onLimpar: () => void;
  placeholder: string;
  id: string;
}) {
  return (
    <form
      onSubmit={(evento) => {
        evento.preventDefault();
        onSubmit();
      }}
      className="flex items-center gap-3 rounded-[18px] border border-slate-200 bg-white px-4 shadow-sm focus-within:border-[#7655a4] focus-within:ring-2 focus-within:ring-[#7655a4]/15"
    >
      <Search aria-hidden="true" size={20} strokeWidth={1.8} className="shrink-0 text-slate-500" />
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <input
        id={id}
        type="search"
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="h-[52px] min-w-0 flex-1 !border-0 bg-transparent text-[15px] text-ink !shadow-none outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
      />
      {valor ? (
        <button
          type="button"
          onClick={onLimpar}
          aria-label="Limpar pesquisa"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
        >
          <X aria-hidden="true" size={16} />
        </button>
      ) : null}
      <button
        type="submit"
        className="admin-action shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold"
      >
        Pesquisar
      </button>
    </form>
  );
}

export function PainelFiltros({
  ativos,
  onLimpar,
  children,
}: {
  ativos: number;
  onLimpar: () => void;
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);

  return (
    <div>
      <div className="flex items-center gap-2 rounded-[18px] border border-slate-200 bg-white shadow-sm">
        <button
          type="button"
          onClick={() => setAberto((atual) => !atual)}
          aria-expanded={aberto}
          className="flex min-h-[52px] flex-1 items-center gap-3 px-4 text-left"
        >
          <SlidersHorizontal aria-hidden="true" size={19} strokeWidth={1.8} className="text-slate-600" />
          <span className="text-[15px] font-semibold text-ink">Filtros</span>
          {ativos > 0 ? (
            <span className="rounded-full bg-[#35215d] px-2 py-0.5 text-[11px] font-bold text-white">
              {ativos}
            </span>
          ) : null}
          <ChevronDown
            aria-hidden="true"
            size={20}
            className={`ml-auto text-slate-500 transition-transform ${aberto ? "rotate-180" : ""}`}
          />
        </button>
        {ativos > 0 ? (
          <button
            type="button"
            onClick={onLimpar}
            className="mr-3 shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-[#50347b] hover:bg-[#f2edf8]"
          >
            Limpar filtros
          </button>
        ) : null}
      </div>

      {aberto ? (
        <div className="mt-3 rounded-[18px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">{children}</div>
      ) : null}
    </div>
  );
}

export function CampoFiltro({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}

export const classeSelectFiltro =
  "h-12 w-full rounded-[14px] border border-slate-200 bg-white px-3.5 text-sm font-medium text-ink outline-none";

export function ImagemOuIcone({
  src,
  alt,
  Icone,
}: {
  src?: string;
  alt: string;
  Icone: LucideIcon;
}) {
  const [falhou, setFalhou] = useState(false);
  return (
    <div className="grid h-[88px] w-[88px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-100 sm:h-[96px] sm:w-[96px]">
      {src && !falhou ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFalhou(true)}
          className="h-full w-full object-contain p-1.5"
        />
      ) : (
        <Icone aria-hidden="true" size={30} strokeWidth={1.5} className="text-slate-400" />
      )}
    </div>
  );
}

export function formatarReal(valor?: number) {
  return valor == null ? "" : valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
