/** Identificação de publicidade pedida pela cláusula 5.1 dos Termos de Afiliados do Mercado Livre. */
export default function AvisoPublicidadeML({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[13px] leading-snug text-text-muted ${className}`}>
      Publicidade · link de afiliado do Mercado Livre
    </p>
  );
}
