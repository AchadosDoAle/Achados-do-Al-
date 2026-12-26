import WhatsAppIcon from "./WhatsAppIcon";

/** Convite do canal na página da oferta, junto do preço. */
export default function ConviteCanal({ expirada }: { expirada: boolean }) {
  return (
    <a
      href="/grupo/site-oferta"
      target="_blank"
      rel="noopener noreferrer"
      className="mt-6 flex items-center gap-3 rounded-xl border border-trust/30 bg-trust/10 p-3.5 transition-colors hover:bg-trust/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-trust"
    >
      <WhatsAppIcon className="h-7 w-7 shrink-0 text-trust" />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold leading-snug text-text">
          {expirada ? "Perdeu esta? Receba as próximas no WhatsApp" : "Receba ofertas como esta no WhatsApp"}
        </span>
        <span className="mt-0.5 block text-sm leading-snug text-text-muted">
          Canal gratuito. Ninguém vê o seu número.
        </span>
      </span>
      <span className="shrink-0 rounded-lg bg-trust px-4 py-2.5 text-sm font-bold text-bg">Seguir</span>
    </a>
  );
}
