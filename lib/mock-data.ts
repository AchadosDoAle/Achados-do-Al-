import { Oferta } from "./types";

export const CATEGORIA_OUTROS = "Outras";

export const CATEGORIAS = [
  "Todos",
  "Casa",
  "Beleza",
  "Tecnologia",
  "Moda",
  "Ferramentas",
  "Infantil",
];

export const CATEGORIAS_ADMIN = [
  "Acessórios",
  "Automotivo",
  "Bebês",
  "Bebidas",
  "Beleza",
  "Brinquedos",
  "Calçados",
  "Casa",
  "Celulares",
  "Cozinha",
  "Cuidados Pessoais",
  "Decoração",
  "Eletrodomésticos",
  "Eletrônicos",
  "Eletroportáteis",
  "Esporte",
  "Ferramentas",
  "Games",
  "Infantil",
  "Informática",
  "Jardim",
  "Livros",
  "Mercado",
  "Moda",
  "Móveis",
  CATEGORIA_OUTROS,
  "Papelaria",
  "Perfumaria",
  "Pet",
  "Relógios",
  "Saúde",
  "Suplementos",
  "Tecnologia",
  "TV e Áudio",
  "Utilidades",
  "Viagem",
];

// Lojas em que o Achado do Alê trabalha com links de afiliado.
// "Outros" existe apenas no painel: ao selecionar essa opção,
// o nome real da loja é digitado manualmente e é esse nome que fica salvo.
export const LOJAS_AFILIADAS = [
  "Mercado Livre",
  "Amazon",
  "Netshoes",
  "Magalu - Magazine Luiza",
  "Shopee",
  "ZZ Mall",
  "BAW",
  "AliExpress",
  "Natura",
  "Avon",
  // Novas parcerias — outubro/2026. Manter as lojas existentes e a opção Outros.
  "Adidas",
  "Dafiti",
  "L'Oréal",
  "Loja NBA",
  "Nike",
  "Samsung",
  "Sephora",
  "ShopTIMÃO",
  // Anunciantes adicionais da Awin (sem duplicar Adidas e Nike).
  "Arno",
  "C&A",
  "Drogal",
  "Fut Fanatics",
  "Intimissimi",
  "KaBuM!",
  "Stanley",
];

export const LOJA_OUTROS = "Outros";
export const LOJAS = [...LOJAS_AFILIADAS, LOJA_OUTROS];

/**
 * Ordem alfabética para menus com nomes de lojas (sem repetir; "Outros" no final).
 * Todo menu suspenso de lojas deve passar por aqui. LOJAS_AFILIADAS mantém a
 * ordem original porque a leitura automática de textos depende dela.
 */
export function ordenarLojas(lojas: Iterable<string>): string[] {
  return Array.from(new Set(lojas)).sort((a, b) => {
    if (a === LOJA_OUTROS) return b === LOJA_OUTROS ? 0 : 1;
    if (b === LOJA_OUTROS) return -1;
    return a.localeCompare(b, "pt-BR", { sensitivity: "base" });
  });
}

/** Lojas parceiras em ordem alfabética, prontas para menus de filtro. */
export const LOJAS_AFILIADAS_ORDENADAS = ordenarLojas(LOJAS_AFILIADAS);
/** O mesmo, com "Outros" no final, para os formulários do painel. */
export const LOJAS_PARA_SELECAO = ordenarLojas(LOJAS);

// Mantém compatibilidade com registros antigos que já podem estar no Supabase.
const ALIASES_LOJAS: Record<string, string> = {
  MercadoLivre: "Mercado Livre",
  Magalu: "Magalu - Magazine Luiza",
  "Magazine Luiza": "Magalu - Magazine Luiza",
  "MagaLu-Magazine Luiza": "Magalu - Magazine Luiza",
  Baw: "BAW",
  "Outra loja": LOJA_OUTROS,
  Loreal: "L'Oréal",
  "L'Oreal": "L'Oréal",
  "L'Oréal Paris": "L'Oréal",
  "Shop Timão": "ShopTIMÃO",
  "Shop Timão Store": "ShopTIMÃO",
  "Shop Timao": "ShopTIMÃO",
  "Loja do Timão": "ShopTIMÃO",
  "NBA Store": "Loja NBA",
};

export function normalizarNomeLoja(loja: string): string {
  const nome = loja.trim();
  if (ALIASES_LOJAS[nome]) return ALIASES_LOJAS[nome];
  // Reconhece grafias sem acento, apóstrofo ou espaço na leitura automática.
  const chave = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’'\s-]/g, "")
    .toLocaleUpperCase("pt-BR");
  const equivalencias: Record<string, string> = {
    LOREAL: "L'Oréal",
    LOREALPARIS: "L'Oréal",
    SHOPTIMAO: "ShopTIMÃO",
    SHOPTIMAOSTORE: "ShopTIMÃO",
    LOJADOTIMAO: "ShopTIMÃO",
    NBASTORE: "Loja NBA",
    LOJANBA: "Loja NBA",
  };
  const nomeDaLista = LOJAS_AFILIADAS.find((afiliada) =>
    afiliada
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[’'\s-]/g, "")
      .toLocaleUpperCase("pt-BR") === chave
  );
  return equivalencias[chave] ?? nomeDaLista ?? nome;
}

export function lojaEhAfiliada(loja: string): boolean {
  return LOJAS_AFILIADAS.includes(normalizarNomeLoja(loja));
}

const agora = new Date().toISOString();

export const OFERTAS_EXEMPLO: Oferta[] = [
  {
    id: "1",
    slug: "fritadeira-eletrica-air-fryer-5l",
    titulo: "Fritadeira elétrica Air Fryer 5L",
    loja: "Magalu - Magazine Luiza",
    categoria: "Casa",
    imagemPrincipal: "/placeholder-produto.png",
    precoAntigo: 349.9,
    precoAtual: 219.9,
    ofereceParcelamento: true,
    parcelas: 6,
    valorParcela: 36.65,
    parcelamentoSemJuros: true,
    cupom: "FRITOU10",
    linkProduto: "#",
    freteGratis: true,
    status: "publicada",
    criadoEm: agora,
    atualizadoEm: agora,
  },
  {
    id: "2",
    slug: "kit-perfumaria-natura-tododia",
    titulo: "Kit perfumaria Natura Tododia",
    loja: "Natura",
    categoria: "Beleza",
    imagemPrincipal: "/placeholder-produto.png",
    precoAntigo: 129.9,
    precoAtual: 89.9,
    linkProduto: "#",
    status: "publicada",
    criadoEm: agora,
    atualizadoEm: agora,
  },
  {
    id: "3",
    slug: "fone-bluetooth-sem-fio",
    titulo: "Fone bluetooth sem fio",
    loja: "Shopee",
    categoria: "Tecnologia",
    imagemPrincipal: "/placeholder-produto.png",
    precoAntigo: 89.9,
    precoAtual: 45.9,
    cupom: "SOM20",
    linkProduto: "#",
    freteGratis: true,
    status: "publicada",
    criadoEm: agora,
    atualizadoEm: agora,
  },
];
