import { Sparkles } from "lucide-react";

/**
 * Aviso de transparência: as ofertas são capturadas e reescritas por IA,
 * que pode errar nome, preço ou link do produto.
 */
export const TEXTO_AVISO_IA =
  "As ofertas são capturadas e reescritas por inteligência artificial, que pode cometer erros no nome, no preço ou no link do produto. Confira sempre na página da loja antes de comprar.";

export default function AvisoIA({ className = "" }: { className?: string }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 text-left ${className}`}
    >
      <Sparkles aria-hidden="true" size={16} strokeWidth={1.9} className="mt-0.5 shrink-0 text-text-muted" />
      <p className="text-sm leading-5 text-text-muted">
        <strong className="font-semibold text-text">Gerado com IA.</strong>{" "}
        {TEXTO_AVISO_IA}
      </p>
    </div>
  );
}
