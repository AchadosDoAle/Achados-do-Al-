import InstagramIcon from "./InstagramIcon";
import { INSTAGRAM_USUARIO } from "@/lib/seo-brand";

/** Convite para seguir o Instagram. A origem separa os cliques em Relatórios. */
export default function ConviteInstagram({ origem, className = "" }: { origem: string; className?: string }) {
  return (
    <a
      href={`/instagram/${origem}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex items-center gap-3 rounded-xl border border-line/[0.12] bg-card p-3.5 transition-colors hover:border-gold/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${className}`}
    >
      <InstagramIcon className="h-7 w-7 shrink-0 text-gold" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug text-text">Siga no Instagram</span>
        <span className="mt-0.5 block truncate text-sm leading-snug text-text-muted">@{INSTAGRAM_USUARIO}</span>
      </span>
      <span className="shrink-0 rounded-lg border border-gold/60 px-4 py-2 text-sm font-bold text-gold">Seguir</span>
    </a>
  );
}
