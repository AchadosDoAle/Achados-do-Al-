export function precoEmReais(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Preço com os centavos no alto, como em encarte de loja. O tamanho vem do font-size de `className`. */
export default function Preco({ valor, className = "" }: { valor: number; className?: string }) {
  const [reais, centavos] = valor
    .toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split(",");
  return (
    <span className={`preco ${className}`}>
      <span className="sr-only">{precoEmReais(valor)}</span>
      <span aria-hidden="true" className="preco-visual">
        <span className="preco-cifrao">R$</span>
        {reais}
        <span className="preco-centavos">,{centavos}</span>
      </span>
    </span>
  );
}
