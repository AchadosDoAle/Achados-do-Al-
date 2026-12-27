/**
 * Passa o texto para maiúsculas sem tocar nos links. Link curto diferencia maiúscula de
 * minúscula: tidd.ly/4agLAoH abre, TIDD.LY/4AGLAOH dá erro.
 */
export function caixaAltaSemLinks(texto: string) {
  return texto
    .split(/(https?:\/\/\S+)/i)
    .map((parte, i) => {
      // Digitando letra a letra, o "https" vira maiúsculo antes de o link ficar completo.
      if (i % 2) return parte.replace(/^https?/i, (inicio) => inicio.toLowerCase());
      return parte.toLocaleUpperCase("pt-BR");
    })
    .join("");
}

/** Link que já foi passado para maiúsculas: as letras originais se perderam e ele não abre. */
export function linkEmCaixaAlta(url: string) {
  return /^[Hh][Tt][Tt][Pp][Ss]?:\/\/[^a-z/]+(?:\/|$)/.test(url);
}
