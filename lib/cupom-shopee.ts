// Resgate de cupom da Shopee: a página onde o cliente ativa os cupons antes de
// comprar. Na oferta, o link fica em "linkCupom" (coluna link_cupom); a chave
// do cadastro está ligada quando a loja é Shopee e esse link está preenchido.

export const ROTULO_RESGATE_SHOPEE = "Resgate de cupom na Shopee";
const LINHA_ROTULO = `🎟️ *${ROTULO_RESGATE_SHOPEE}:*`;

// A leitura automática remove caracteres invisíveis dos emojis antes de comparar.
const semInvisiveis = (texto: string) => texto.replace(/\uFE0F/g, "").trim();
const ehRotuloProprio = (linha: string) => semInvisiveis(linha) === semInvisiveis(LINHA_ROTULO);

const URL_REGEX = /https?:\/\/[^\s)\]}*_~]+/gi;
const HOSTS_SHOPEE = ["shopee.com.br", "shope.ee", "shp.ee", "shopee.promo"];

export function ehLojaShopee(loja?: string) {
  return (loja ?? "").trim().toLowerCase() === "shopee";
}

export function linkDeResgateValido(link: string) {
  try {
    return new URL(link.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

export function resgateShopeeAtivo(oferta: { loja?: string; linkCupom?: string }) {
  return ehLojaShopee(oferta.loja) && Boolean(oferta.linkCupom?.trim());
}

function urlsDaLinha(linha: string) {
  return (linha.match(URL_REGEX) ?? []).map((url) => url.replace(/[.,;]+$/, ""));
}

function ehLinkShopee(url: string) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return HOSTS_SHOPEE.some((dominio) => host === dominio || host.endsWith(`.${dominio}`));
  } catch {
    return false;
  }
}

function ehLinkDoProprioSite(url: string) {
  return /achadosdoale\.com\/(?:grupo|baixar|bio)/i.test(url);
}

// "Resgate todos os cupons aqui:", "Ative o cupom neste link:". Linhas de preço
// ("R$ 64,90 no Pix com cupom") e de compra ("Compre aqui:") não contam.
function falaDeResgate(linha: string) {
  return /cupo(?:m|ns)\b/i.test(linha) &&
    /resgat|ativ[ae]|pegue|colete|link|p[aá]gina|aqui/i.test(linha) &&
    !/no\s+pix|por\s+apenas|compre|confira/i.test(linha);
}

type LinkDeCupom = { url: string; linhaRotulo: number; linhaUrl: number };

/** Acha o link de resgate no texto. O rótulo pode estar na mesma linha ou na anterior. */
function acharLinkDeCupom(linhas: string[], linkProduto?: string): LinkDeCupom | undefined {
  // O bloco escrito por este arquivo tem prioridade sobre qualquer outra frase.
  const proprio = linhas.findIndex((linha) => ehRotuloProprio(linha));
  const urlPropria = proprio < 0 ? undefined : urlsDaLinha(linhas[proprio + 1] ?? "")[0];
  if (urlPropria) return { url: urlPropria, linhaRotulo: proprio, linhaUrl: proprio + 1 };

  const links = linhas.flatMap((linha, indice) => urlsDaLinha(linha).map((url) => ({ url, indice })))
    .filter(({ url }) => !ehLinkDoProprioSite(url));
  // Com um link só, ele é o do produto, mesmo que a frase fale em cupom.
  if (new Set(links.map(({ url }) => url)).size < 2) return undefined;

  for (const { url, indice } of links) {
    if (!ehLinkShopee(url) || url === linkProduto?.trim()) continue;
    const naMesmaLinha = linhas[indice].replace(URL_REGEX, "");
    if (/[\p{L}\p{N}]/u.test(naMesmaLinha)) {
      if (falaDeResgate(naMesmaLinha)) return { url, linhaRotulo: indice, linhaUrl: indice };
      continue;
    }
    let anterior = indice - 1;
    while (anterior >= 0 && !linhas[anterior].trim()) anterior -= 1;
    if (anterior >= 0 && !urlsDaLinha(linhas[anterior]).length && falaDeResgate(linhas[anterior])) {
      return { url, linhaRotulo: anterior, linhaUrl: indice };
    }
  }
  return undefined;
}

/**
 * Lê o texto de uma oferta da Shopee.
 * - link: o link de resgate escrito no texto, quando houver;
 * - pedeResgate: o texto manda resgatar cupons, com ou sem link (o agente
 *   escreve "RESGATE OS CUPONS NA PÁGINA"). Sem link, usa-se o link padrão.
 */
export function detectarResgateShopee(texto: string): { link?: string; pedeResgate: boolean } {
  const linhas = texto.split(/\r?\n/);
  const link = acharLinkDeCupom(linhas)?.url;
  return {
    link,
    pedeResgate: Boolean(link) || linhas.some((linha) => /\bresgat\w*[^\n]*\bcupo(?:m|ns)\b/i.test(linha)),
  };
}

function removerBlocoProprio(linhas: string[]) {
  const resultado = [...linhas];
  const inicio = resultado.findIndex((linha) => ehRotuloProprio(linha));
  if (inicio < 0) return resultado;
  const temUrl = urlsDaLinha(resultado[inicio + 1] ?? "").length > 0;
  resultado.splice(inicio, temUrl ? 2 : 1);
  // Tira também a linha em branco que separava o bloco do link do produto.
  if (inicio > 0 && !resultado[inicio - 1].trim() && !(resultado[inicio] ?? "").trim()) resultado.splice(inicio - 1, 1);
  return resultado;
}

/**
 * Texto da publicação com o link de resgate SEMPRE depois do link do produto.
 * Pode ser aplicada várias vezes sem repetir o link. Com a chave desligada, só
 * retira o bloco que esta função colocou; o que foi digitado continua igual.
 */
export function textoComResgateShopee(
  texto: string,
  oferta: { loja?: string; linkCupom?: string; linkProduto?: string }
) {
  if (!texto.trim()) return texto;
  const originais = texto.split(/\r?\n/);

  if (!resgateShopeeAtivo(oferta)) {
    const semBloco = removerBlocoProprio(originais);
    return semBloco.length === originais.length ? texto : semBloco.join("\n");
  }

  const linkCupom = oferta.linkCupom!.trim();
  let linhas = [...originais];
  let bloco = [LINHA_ROTULO, linkCupom];

  const existente = acharLinkDeCupom(linhas, oferta.linkProduto);
  if (existente) {
    // Reaproveita a frase escrita no texto e só garante o link certo.
    const trocar = (linha: string) => linha.split(existente.url).join(linkCupom);
    const { linhaRotulo, linhaUrl } = existente;
    bloco = linhaRotulo === linhaUrl
      ? [trocar(linhas[linhaUrl])]
      : [linhas[linhaRotulo], trocar(linhas[linhaUrl])];
    if (linhaDoProduto(linhas, oferta.linkProduto, existente.url) < linhaRotulo) {
      if (existente.url === linkCupom) return texto;
      linhas[linhaUrl] = trocar(linhas[linhaUrl]);
      return linhas.join("\n");
    }
    linhas = linhas.filter((_, indice) => indice !== linhaRotulo && indice !== linhaUrl);
  } else if (linhas.some((linha) => ehRotuloProprio(linha))) {
    linhas = removerBlocoProprio(linhas);
  }

  const posicao = linhaDoProduto(linhas, oferta.linkProduto, linkCupom);
  if (posicao < 0) return [...linhas, "", ...bloco].join("\n");
  linhas.splice(posicao + 1, 0, "", ...bloco);
  return linhas.join("\n");
}

function linhaDoProduto(linhas: string[], linkProduto: string | undefined, linkCupom: string) {
  const produto = linkProduto?.trim();
  if (produto) {
    const exata = linhas.findIndex((linha) => urlsDaLinha(linha).includes(produto));
    if (exata >= 0) return exata;
  }
  return linhas.findIndex((linha) =>
    urlsDaLinha(linha).some((url) => url !== linkCupom && !ehLinkDoProprioSite(url)));
}
