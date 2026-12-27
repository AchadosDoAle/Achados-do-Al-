import { linkEmCaixaAlta } from "./caixa-alta";
import { LOJAS_AFILIADAS, normalizarNomeLoja } from "./mock-data";
import { CupomFormValues } from "./types";
import { detectarLojaDeclarada } from "./detectar-loja-declarada";

export type ResultadoLeituraCupom = {
  valores: Partial<CupomFormValues>;
  camposDetectados: string[];
  validadeData?: string;
  validadeHora?: string;
};

function textoBase(texto: string) {
  return texto
    .replace(/\u00A0/g, " ")
    .replace(/[\*~`]/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[’]/g, "'");
}

function detectarLoja(texto: string) {
  const declarada = detectarLojaDeclarada(texto);
  if (declarada) return declarada;
  const t = texto.toLocaleUpperCase("pt-BR");
  const nomeExplicito = texto.match(/(?:^|\n)\s*(?:LOJA|SITE|VENDIDO\s+POR)\s*[:\-–—]\s*([^\n|•]{2,80})/i)?.[1];
  if (nomeExplicito) {
    const normalizada = normalizarNomeLoja(nomeExplicito.replace(/[;,.]+$/, "").trim());
    const chave = (nome: string) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'\s-]/g, "").toUpperCase();
    const afiliada = LOJAS_AFILIADAS.find((loja) => chave(loja) === chave(normalizada));
    if (afiliada) return afiliada;
  }
  const aliases: Array<[string, string]> = [
    ["MERCADO LIVRE", "Mercado Livre"],
    ["MERCADOLIVRE", "Mercado Livre"],
    ["AMAZON", "Amazon"],
    ["NETSHOES", "Netshoes"],
    ["MAGAZINE LUIZA", "Magalu - Magazine Luiza"],
    ["MAGALU", "Magalu - Magazine Luiza"],
    ["SHOPEE", "Shopee"],
    ["ZZ MALL", "ZZ Mall"],
    ["BAW", "BAW"],
    ["ALIEXPRESS", "AliExpress"],
    ["NATURA", "Natura"],
    ["AVON", "Avon"],
    ["DAFITI", "Dafiti"],
    ["SEPHORA", "Sephora"],
    ["SHOP TIMÃO", "ShopTIMÃO"],
    ["SHOP TIMAO", "ShopTIMÃO"],
    ["SHOPTIMÃO", "ShopTIMÃO"],
    ["SHOPTIMAO", "ShopTIMÃO"],
    ["LOJA NBA", "Loja NBA"],
    ["NBA STORE", "Loja NBA"],
  ];

  for (const [chave, loja] of aliases) {
    if (t.includes(chave)) return normalizarNomeLoja(loja);
  }
  const marcasTambemLojas = new Set(["Adidas", "Nike", "Samsung", "L'Oréal"]);
  for (const loja of LOJAS_AFILIADAS) {
    if (marcasTambemLojas.has(loja)) continue;
    if (t.includes(loja.toLocaleUpperCase("pt-BR"))) return loja;
  }
  return undefined;
}

function numeroPt(valor?: string) {
  if (!valor) return undefined;
  const n = Number(valor.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

function detectarCodigoCupom(texto: string) {
  const proibidos = new Set([
    "VALIDO", "VALIDA", "APLICAVEL", "PESSOAL", "EXCLUSIVO", "DESCONTO",
    "BENEFICIO", "SOMENTE", "ENQUANTO", "LIMITADO", "LIBERADO", "ATIVO",
    "OFERTA", "PROMOCAO", "LOJA", "OFICIAL", "CUPOM", "UTILIZE", "PARA",
    "PRODUTOS", "SELECIONADOS", "PERCENTUAL", "CODIGO", "GRATIS"
  ]);
  const codigoValido = (candidato?: string) => {
    if (!candidato) return undefined;
    const codigo = candidato.toLocaleUpperCase("pt-BR");
    // Evita datas, percentuais, termos comuns e textos publicitários.
    if (!/^[A-Z0-9][A-Z0-9_-]{3,39}$/.test(codigo) ||
        !/[A-Z]/.test(codigo) || proibidos.has(codigo)) return undefined;
    return codigo;
  };

  const linhas = texto.split(/\r?\n/).map((linha) =>
    linha.replace(/^[^\p{L}\p{N}]+/gu, "").trim()
  );

  for (const linha of linhas) {
    // "CUPOM: DESCONTOU", "🎟️ CUPOM LIBERADO: VAIBARATO",
    // "CÓDIGO DO CUPOM: XYZ123" e "USE O CUPOM VAIBARATO".
    const explicito = linha.match(
      /^(?:(?:C[ÓO]DIGO\s+(?:DO\s+)?CUPOM|C[ÓO]DIGO|CUPOM(?:\s+(?:LIBERADO|ATIVO|V[ÁA]LIDO|DE\s+DESCONTO))?|USE\s+(?:O\s+)?CUPOM)\s*[:\-–—]?\s*)([A-Z0-9][A-Z0-9_-]{3,39})\b/i
    )?.[1];
    const identificado = codigoValido(explicito);
    if (identificado) return identificado;
  }

  // Relatórios e posts curtos: "*DESCONTOU* - 25% DE DESCONTO"
  // ou "VAIBARATO - 22% OFF - SEM VALIDADE".
  for (const linha of linhas) {
    const nomeNoInicio = linha.match(
      /^([A-Z0-9][A-Z0-9_-]{3,39})\s*[-–—|:]\s*(?:\d{1,3}(?:[.,]\d{1,2})?\s*%|R\s*\$\s*[\d.,]+\s*(?:OFF|DE\s+DESCONTO))/i
    )?.[1];
    const identificado = codigoValido(nomeNoInicio);
    if (identificado) return identificado;
  }

  // "Use o cupom DESCONTOU para aproveitar" dentro da descrição.
  for (const match of texto.matchAll(/\b(?:USE\s+(?:O\s+)?CUPOM|CUPOM\s*[:\-–—])\s*([A-Z0-9][A-Z0-9_-]{3,39})\b/gi)) {
    const identificado = codigoValido(match[1]);
    if (identificado) return identificado;
  }
  return undefined;
}

function detectarPercentual(texto: string) {
  for (const match of texto.matchAll(/\b(\d{1,3}(?:[.,]\d{1,2})?)\s*%\s*(?:OFF|DE\s+DESCONTO|EM|NOS?|NAS?|DOS?|DAS?)?/gi)) {
    const n = numeroPt(match[1]);
    if (n != null && n > 0 && n <= 100) return n;
  }
  return undefined;
}

function detectarValorCupom(texto: string) {
  const padroes: Array<[RegExp, (v: string) => string]> = [
    [/limite(?:\s+de\s+desconto(?:\s+do\s+benef[ií]cio)?)?\s*(?:é\s+de|e\s+de|é|e|de|:)?\s*R\s*\$\s*([\d.]+(?:,\d{2})?)/i, (v) => `LIMITE DE R$${v}`],
    [/desconto\s+m[aá]x(?:imo|\.)?\s*(?:é\s+de|de|:)?\s*R\s*\$\s*([\d.]+(?:,\d{2})?)/i, (v) => `DESCONTO MÁX. R$${v}`],
    [/R\s*\$\s*([\d.]+(?:,\d{2})?)\s+de\s+desconto/i, (v) => `R$${v} DE DESCONTO`],
  ];
  for (const [regex, formatar] of padroes) {
    const m = texto.match(regex);
    if (m?.[1]) return formatar(m[1]);
  }
  return undefined;
}

function anoCompleto(ano: string) {
  return ano.length === 2 ? `20${ano}` : ano;
}

function detectarValidade(texto: string) {
  // Formato muito comum nos termos do Mercado Livre:
  // "Cupom válido apenas 21/09/26 até às 23h59"
  // Também aceita 21/09/2026, 23:59, "às 23h59", "até 23h59" etc.
  const datas = Array.from(
    texto.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b/gi)
  );

  if (datas.length) {
    // Em campanhas que trazem início e fim, a última data costuma ser o término.
    const m = datas[datas.length - 1];
    const indiceFim = (m.index ?? 0) + m[0].length;
    const trechoDepois = texto.slice(indiceFim, indiceFim + 80);

    // Procura o horário logo depois da data, inclusive em frases como
    // "21/09/26 até às 23h59".
    const horarioDepois = trechoDepois.match(
      /(?:\s|,|-)*(?:(?:at[eé]\s*)?(?:[àa]s?\s*)?)?(\d{1,2})\s*(?:h|:)\s*(\d{2})\b/i
    );

    let hora = horarioDepois?.[1];
    let minuto = horarioDepois?.[2];

    // Também cobre o formato inverso: "até 23h59 do dia 21/09/26".
    if (!hora || !minuto) {
      const trechoAntes = texto.slice(Math.max(0, (m.index ?? 0) - 80), m.index ?? 0);
      const horariosAntes = Array.from(
        trechoAntes.matchAll(/(\d{1,2})\s*(?:h|:)\s*(\d{2})/gi)
      );
      const ultimoHorario = horariosAntes[horariosAntes.length - 1];
      if (ultimoHorario) {
        hora = ultimoHorario[1];
        minuto = ultimoHorario[2];
      }
    }

    return {
      data: `${anoCompleto(m[3])}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`,
      hora:
        hora && minuto
          ? `${hora.padStart(2, "0")}:${minuto}`
          : "23:59",
    };
  }

  return undefined;
}

export function interpretarTextoCupom(textoOriginal: string): ResultadoLeituraCupom {
  const texto = textoBase(textoOriginal);
  const valores: Partial<CupomFormValues> = {};
  const camposDetectados: string[] = [];

  const loja = detectarLoja(texto);
  if (loja) {
    valores.loja = loja;
    camposDetectados.push("loja");
  }

  const codigo = detectarCodigoCupom(texto);
  if (codigo) {
    valores.nomeCupom = codigo;
    camposDetectados.push("código do cupom");
  }

  const percentual = detectarPercentual(texto);
  if (percentual != null) {
    valores.descontoPercentual = percentual;
    camposDetectados.push("desconto");
  }

  const valorCupom = detectarValorCupom(texto);
  if (valorCupom) {
    valores.valorCupom = valorCupom.toLocaleUpperCase("pt-BR");
    camposDetectados.push("valor/limite do cupom");
  }

  const urls = Array.from(texto.matchAll(/https?:\/\/[^\s)\]}]+/gi)).map((m) =>
    m[0].replace(/[.,;]+$/, "")
  );
  // Texto salvo antes da correção traz o link em maiúsculas, que não abre: não usar.
  const linkDestino = urls.find((url) =>
    !linkEmCaixaAlta(url) &&
    !/^(?:https?:\/\/)?(?:www\.)?achadosdoale\.com\/(?:grupo|p\/|c\/)/i.test(url)
  );
  if (linkDestino) {
    valores.linkProdutos = linkDestino;
    camposDetectados.push("link");
  }

  const validade = detectarValidade(texto);
  if (validade) camposDetectados.push("validade");

  return {
    valores,
    camposDetectados,
    validadeData: validade?.data,
    validadeHora: validade?.hora,
  };
}
