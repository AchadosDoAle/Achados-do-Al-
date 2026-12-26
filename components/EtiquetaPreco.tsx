import Preco from "./Preco";

/**
 * A etiqueta do logo carregando o preço. Só aparece na oferta imperdível da home
 * e na página da oferta: usada em todo lugar, deixaria de chamar atenção.
 */
export default function EtiquetaPreco({
  valor,
  pix = false,
  esgotada = false,
  balancar = false,
  className = "",
}: {
  valor: number;
  pix?: boolean;
  esgotada?: boolean;
  balancar?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`etiqueta ${esgotada ? "etiqueta-esgotada" : ""} ${balancar ? "etiqueta-balanca" : ""} ${className}`}
      data-longo={valor >= 10000 ? "true" : undefined}
    >
      <Preco valor={valor} />
      {esgotada ? (
        <span className="etiqueta-nota">Esgotado</span>
      ) : pix ? (
        <span className="etiqueta-nota">no<br />Pix</span>
      ) : null}
    </div>
  );
}
