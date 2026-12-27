/**
 * Marca o momento em que uma página guardada foi montada. O LivePublicUpdates lê essa hora
 * para trocar, sem recarregar, uma página que ficou velha por falta de visitas.
 */
export default function MarcaDeGeracao() {
  return <span hidden data-gerada-em={Date.now()} />;
}
