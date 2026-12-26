import {
  CATEGORIAS_ADMIN,
  LOJAS_AFILIADAS,
  normalizarNomeLoja,
} from "./mock-data";
import { OfertaFormValues } from "./types";
import { detectarLojaDeclarada } from "./detectar-loja-declarada";
import { detectarResgateShopee, ehLojaShopee } from "./cupom-shopee";

export type ResultadoLeituraOferta = {
  valores: Partial<OfertaFormValues>;
  camposDetectados: string[];
  /** Oferta da Shopee que manda resgatar cupom, mas sem o link no texto: usar o link padrão. */
  usarLinkResgatePadrao: boolean;
};

/** Normaliza Markdown/WhatsApp sem alterar o texto original. */
function normalizarEntrada(texto: string) {
  return texto
    .replace(/\r\n?/g, "\n")
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/\\([*_~])/g, "$1")
    .replace(/[\uFE0E\uFE0F\u200B-\u200D\u2060]/g, "");
}

function limparMarkdown(texto: string) {
  return texto
    .replace(/[\*_~`]/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    // Remove seletores invisíveis que costumam sobrar depois dos emojis
    // (ex.: ⚠️ deixa U+FE0F), evitando que uma linha de aviso seja
    // interpretada como nome do produto.
    .replace(/[\uFE0E\uFE0F\u200B-\u200D\u2060]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[^\p{L}\p{N}]+/gu, "")
    .trim();
}

function moedaParaNumero(valor?: string) {
  if (!valor) return undefined;
  const limpo = valor.trim().replace(/\s/g, "");
  // Formato brasileiro: 47 | 47,9 | 47,90 | 1.299 | 1.299,90.
  // Pontos são tratados como separadores de milhar e a vírgula como decimal.
  const normalizado = limpo.replace(/\./g, "").replace(",", ".");
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : undefined;
}

const VALOR_BR = String.raw`[\d.]+(?:,\d{1,2})?`;

function matchMoeda(texto: string, expressoes: RegExp[]) {
  return moedaParaNumero(primeiroMatch(texto, expressoes));
}

function primeiroMatch(texto: string, regexes: RegExp[]) {
  for (const regex of regexes) {
    const match = texto.match(regex);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

function detectarLoja(texto: string) {
  const declarada = detectarLojaDeclarada(texto);
  if (declarada) return declarada;
  const lojaExplicita = primeiroMatch(texto, [
    /(?:^|\n)\s*(?:LOJA|SITE|VENDIDO\s+POR)\s*[:\-–—]\s*([^\n|•]{2,80})/i,
  ]);
  if (lojaExplicita) {
    const limpa = limparMarkdown(lojaExplicita).replace(/[;,.]+$/, "").trim();
    const normalizada = normalizarNomeLoja(limpa);
    const afiliada = LOJAS_AFILIADAS.find(
      (loja) => normalizarBusca(loja) === normalizarBusca(normalizada)
    );
    if (afiliada) return afiliada;
  }

  // Mensagens de WhatsApp frequentemente informam a loja em uma linha isolada,
  // normalmente precedida por emoji (ex.: "🏪 Nike"). Reconhece apenas nomes
  // exatos da lista de lojas, nunca uma marca mencionada dentro do título.
  const linhas = texto.split(/\r?\n/).map((linha) => limparMarkdown(linha));
  for (let i = 0; i < linhas.length; i += 1) {
    const linha = linhas[i];
    if (!linha || linha.includes(":")) continue;
    const nomeExato = LOJAS_AFILIADAS.find(
      (loja) => normalizarBusca(linha) === normalizarBusca(loja)
    );
    if (!nomeExato) continue;
    const proximaLinha = linhas.slice(i + 1).find(Boolean);
    // Exige uma linha seguinte de conteúdo para evitar classificar uma menção
    // solta no rodapé ou no aviso como identificação de loja.
    if (proximaLinha && proximaLinha.length >= 6) return nomeExato;
  }

  const textoNormalizado = texto.toLocaleUpperCase("pt-BR");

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
    if (textoNormalizado.includes(chave)) return normalizarNomeLoja(loja);
  }

  // Adidas, Nike, Samsung e L'Oréal também são MARCAS de produtos.
  // Não considerar mera menção ao nome como evidência de loja vendedora.
  // Com "LOJA: ..." acima, essas quatro continuam sendo reconhecidas.
  const marcasTambemLojas = new Set(["Adidas", "Nike", "Samsung", "L'Oréal"]);
  for (const loja of LOJAS_AFILIADAS) {
    if (marcasTambemLojas.has(loja)) continue;
    if (textoNormalizado.includes(loja.toLocaleUpperCase("pt-BR"))) return loja;
  }

  return undefined;
}

function normalizarBusca(texto: string) {
  return limparMarkdown(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleUpperCase("pt-BR")
    .replace(/[^A-Z0-9+#.\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function contemTermo(textoNormalizado: string, termo: string) {
  const alvo = normalizarBusca(termo);
  if (!alvo) return false;
  const escapado = alvo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escapado}(?=\\s|$)`, "i").test(textoNormalizado);
}

type RegraCategoria = {
  categoria: string;
  termos: string[];
};

const REGRAS_CATEGORIA: RegraCategoria[] = [
  { categoria: "Acessórios", termos: ["CAPA PARA CELULAR", "CAPA PARA IPHONE", "PELICULA CELULAR", "PELICULA", "BOLSA", "CARTEIRA", "CINTO", "BONE", "OCULOS", "MOCHILA", "POCHETE"] },
  { categoria: "Automotivo", termos: ["PNEU", "CAPACETE", "OLEO MOTOR", "LIMPA VIDRO", "ASPIRADOR AUTOMOTIVO", "CENTRAL MULTIMIDIA", "CARRO", "MOTOCICLETA", "AUTOMOTIVO"] },
  { categoria: "Bebês", termos: ["FRALDA BEBE", "FRALDA INFANTIL", "MAMADEIRA", "CHUPETA", "CADEIRINHA BEBE", "CARRINHO DE BEBE", "BOLSA MATERNIDADE", "BERCO", "BEBE"] },
  { categoria: "Bebidas", termos: ["REFRIGERANTE", "SUCO", "NECTAR", "AGUA MINERAL", "AGUA COM GAS", "ENERGETICO", "ISOTONICO", "CHA GELADO", "CAFE", "CAPSULA DE CAFE", "CERVEJA", "VINHO", "ESPUMANTE", "WHISKY", "VODKA", "GIN", "BEBIDA", "COCA COLA", "COCA-COLA", "PEPSI", "RED BULL", "MONSTER", "HEINEKEN", "BRAHMA", "SKOL"] },
  { categoria: "Beleza", termos: ["MAQUIAGEM", "BATOM", "BASE FACIAL", "MASCARA CILIOS", "SKINCARE", "SERUM FACIAL", "CREME FACIAL", "SECADOR DE CABELO", "CHAPINHA", "ESCOVA SECADORA", "MODELADOR DE CACHOS"] },
  { categoria: "Brinquedos", termos: ["BRINQUEDO", "BONECA", "BONECO", "LEGO", "HOT WHEELS", "NERF", "MASSINHA", "QUEBRA CABECA", "CARRINHO CONTROLE", "JOGO INFANTIL"] },
  { categoria: "Calçados", termos: ["TENIS", "SAPATO", "SANDALIA", "CHINELO", "BOTA", "SAPATILHA"] },
  { categoria: "Casa", termos: ["CHUVEIRO", "TOALHA", "LENCOL", "EDREDOM", "TRAVESSEIRO", "ROUPA DE CAMA", "VARAL", "ORGANIZADOR", "LIMPEZA"] },
  { categoria: "Celulares", termos: ["SMARTPHONE", "CELULAR", "IPHONE", "GALAXY S", "GALAXY A", "GALAXY M", "MOTO G", "MOTO EDGE", "REDMI NOTE", "POCO X", "POCO F"] },
  { categoria: "Cozinha", termos: ["PANELA", "FRIGIDEIRA", "ASSADEIRA", "PRATO", "TALHER", "COPO", "JOGO DE JANTAR", "GARRAFA TERMICA", "FACA", "FORMA", "UTENSILIO COZINHA"] },
  { categoria: "Cuidados Pessoais", termos: ["SHAMPOO", "CONDICIONADOR", "SABONETE", "CREME DENTAL", "PASTA DE DENTE", "ESCOVA DE DENTE", "FIO DENTAL", "ENXAGUANTE BUCAL", "DESODORANTE", "ANTITRANSPIRANTE", "ABSORVENTE", "PAPEL HIGIENICO", "BARBEADOR", "APARELHO DE BARBEAR", "GILLETTE", "HIGIENE PESSOAL", "HIDRATANTE CORPORAL", "COLGATE", "ORAL B", "ORAL-B", "REXONA", "NEUTROGENA", "ELSEVE", "SEDA", "HEAD SHOULDERS"] },
  { categoria: "Decoração", termos: ["QUADRO", "TAPETE", "CORTINA", "ALMOFADA", "ESPELHO", "VASO DECORATIVO", "DECORACAO", "ABAJUR"] },
  { categoria: "Eletrodomésticos", termos: ["GELADEIRA", "REFRIGERADOR", "FOGAO", "FREEZER", "MICRO ONDAS", "MICROONDAS", "LAVA E SECA", "MAQUINA DE LAVAR", "LAVA LOUCAS", "AR CONDICIONADO"] },
  { categoria: "Eletrônicos", termos: ["TABLET", "E READER", "KINDLE", "PROJETOR", "CAMERA", "DRONE", "POWER BANK", "CARREGADOR", "CABO USB", "HUB USB", "FIRE TV", "CHROMECAST", "ECHO DOT", "ALEXA"] },
  { categoria: "Eletroportáteis", termos: ["AIR FRYER", "FRITADEIRA", "CAFETEIRA", "LIQUIDIFICADOR", "BATEDEIRA", "MIXER", "SANDUICHEIRA", "TORRADEIRA", "ASPIRADOR", "VENTILADOR", "FERRO DE PASSAR", "PANELA ELETRICA"] },
  { categoria: "Esporte", termos: ["BICICLETA", "ACADEMIA", "HALTER", "KIT PESOS", "BOLA FUTEBOL", "BOLA VOLEI", "RAQUETE", "ESPORTIVO", "ESPORTIVA"] },
  { categoria: "Ferramentas", termos: ["FURADEIRA", "PARAFUSADEIRA", "SERRA", "MARTELO", "CHAVE DE IMPACTO", "ESMERILHADEIRA", "LIXADEIRA", "FERRAMENTA"] },
  { categoria: "Games", termos: ["PLAYSTATION", "PS5", "PS4", "XBOX", "NINTENDO SWITCH", "CONSOLE", "CONTROLE GAMER", "CADEIRA GAMER", "GAMER"] },
  { categoria: "Informática", termos: ["NOTEBOOK", "LAPTOP", "COMPUTADOR", "MONITOR", "TECLADO", "MOUSE", "SSD", "HD EXTERNO", "IMPRESSORA", "ROTEADOR", "WEBCAM", "PLACA DE VIDEO", "PROCESSADOR", "MEMORIA RAM", "MESA DIGITALIZADORA"] },
  { categoria: "Infantil", termos: ["ROUPA INFANTIL", "CONJUNTO INFANTIL", "CAMISETA INFANTIL", "TENIS INFANTIL", "FANTASIA INFANTIL", "CRIANCA", "INFANTIL"] },
  { categoria: "Jardim", termos: ["MANGUEIRA", "CORTADOR DE GRAMA", "ROCADEIRA", "PODADOR", "JARDINAGEM", "JARDIM", "VASO PLANTA"] },
  { categoria: "Livros", termos: ["LIVRO", "BOX DE LIVROS", "LIVROS", "ROMANCE", "HQ ", "MANGA"] },
  { categoria: "Mercado", termos: ["CHOCOLATE", "BISCOITO", "ALIMENTO", "AZEITE", "ARROZ", "FEIJAO", "MACARRAO", "ACUCAR", "LEITE EM PO", "MOLHO", "TEMPERO"] },
  { categoria: "Moda", termos: ["CAMISA", "CAMISETA", "CALCA", "VESTIDO", "JAQUETA", "MOLETOM", "SHORT", "BERMUDA", "BLUSA", "ROUPA"] },
  { categoria: "Móveis", termos: ["SOFA", "MESA DE JANTAR", "MESA ESCRITORIO", "CADEIRA ESCRITORIO", "GUARDA ROUPA", "ESTANTE", "RACK", "CRIADO MUDO", "CAMA BOX", "CADEIRA", "MESA"] },
  { categoria: "Papelaria", termos: ["CADERNO", "CANETA", "LAPIS", "PAPELARIA", "ESTOJO", "MOCHILA ESCOLAR", "MARCA TEXTO"] },
  { categoria: "Perfumaria", termos: ["PERFUME", "COLONIA", "EAU DE PARFUM", "EAU DE TOILETTE", "BODY SPLASH", "DESODORANTE COLONIA"] },
  { categoria: "Pet", termos: ["RACAO", "PETISCO PET", "AREIA GATO", "CACHORRO", "GATO", "PETSHOP"] },
  { categoria: "Relógios", termos: ["SMARTWATCH", "SMART WATCH", "SMARTBAND", "SMART BAND", "RELOGIO", "G SHOCK", "APPLE WATCH", "GALAXY WATCH", "MI BAND"] },
  { categoria: "Saúde", termos: ["TERMOMETRO", "MEDIDOR DE PRESSAO", "OXIMETRO", "INALADOR", "NEBULIZADOR", "BALANCA DIGITAL", "SAUDE"] },
  { categoria: "Suplementos", termos: ["WHEY", "CREATINA", "SUPLEMENTO", "PROTEINA", "PRE TREINO", "BCAA", "COLAGENO"] },
  { categoria: "TV e Áudio", termos: ["SMART TV", "TELEVISAO", "SOUNDBAR", "CAIXA DE SOM", "FONE DE OUVIDO", "FONE BLUETOOTH", "FONE", "HEADPHONE", "HEADSET", "EARBUD", "AIRPODS", "JBL", "HOME THEATER", "SMART SPEAKER", "TV "] },
  { categoria: "Utilidades", termos: ["LANTERNA", "PILHA", "EXTENSAO", "FILTRO DE LINHA", "CAIXA ORGANIZADORA", "ORGANIZADOR MULTIUSO", "UTILIDADE"] },
  { categoria: "Viagem", termos: ["MALA DE VIAGEM", "MALA BORDO", "NECESSAIRE", "ORGANIZADOR DE MALA", "TRAVESSEIRO VIAGEM", "CADEADO TSA", "VIAGEM"] },
];

function detectarCategoria(texto: string, titulo?: string) {
  const categoriaExplicita = primeiroMatch(texto, [/(?:^|\n)[^\n]*?\bCategoria\s*[:\-–—]?\s*([^\n|•]+)/i]);
  if (categoriaExplicita) {
    const normalizada = normalizarBusca(categoriaExplicita);
    const encontrada = CATEGORIAS_ADMIN.find((categoria) => normalizarBusca(categoria) === normalizada);
    if (encontrada) return encontrada;
  }

  const tituloNormalizado = normalizarBusca(titulo ?? "");
  const textoNormalizado = normalizarBusca(texto);
  let melhor: { categoria: string; pontos: number } | undefined;

  for (const regra of REGRAS_CATEGORIA) {
    if (!CATEGORIAS_ADMIN.includes(regra.categoria)) continue;
    let pontosTitulo = 0;
    let pontosTexto = 0;

    for (const termo of regra.termos) {
      const tamanho = Math.min(normalizarBusca(termo).length, 24);
      if (tituloNormalizado && contemTermo(tituloNormalizado, termo)) {
        pontosTitulo += 12 + tamanho / 4;
      } else if (contemTermo(textoNormalizado, termo)) {
        pontosTexto += 2 + tamanho / 12;
      }
    }

    const pontos = pontosTitulo > 0 ? pontosTitulo + Math.min(pontosTexto, 3) : pontosTexto;
    if (pontos > 0 && (!melhor || pontos > melhor.pontos)) melhor = { categoria: regra.categoria, pontos };
  }

  return melhor?.categoria;
}

const MARCAS_CONHECIDAS: Array<[string, string]> = [
  ["BLACK+DECKER", "BLACK+DECKER"], ["BLACK DECKER", "BLACK+DECKER"], ["O BOTICARIO", "O BOTICÁRIO"], ["FISHER PRICE", "FISHER-PRICE"],
  ["NEW BALANCE", "NEW BALANCE"], ["WESTERN DIGITAL", "WESTERN DIGITAL"], ["MERCUSYS", "MERCUSYS"], ["INTELBRAS", "INTELBRAS"], ["LOGITECH", "LOGITECH"],
  ["THUNDERX3", "THUNDERX3"], ["WACOM", "WACOM"], ["REDRAGON", "REDRAGON"], ["HYPERX", "HYPERX"], ["CORSAIR", "CORSAIR"], ["RAZER", "RAZER"], ["MSI", "MSI"], ["GIGABYTE", "GIGABYTE"], ["FORTREK", "FORTREK"],
  ["ELECTROLUX", "ELECTROLUX"], ["BRASTEMP", "BRASTEMP"], ["BRITANIA", "BRITÂNIA"], ["MONDIAL", "MONDIAL"], ["PHILCO", "PHILCO"], ["PHILIPS", "PHILIPS"], ["PANASONIC", "PANASONIC"],
  ["SAMSUNG", "SAMSUNG"], ["MOTOROLA", "MOTOROLA"],
  ["XIAOMI", "XIAOMI"], ["POCO", "POCO"], ["REALME", "REALME"], ["APPLE", "APPLE"],
  ["LENOVO", "LENOVO"], ["ACER", "ACER"], ["ASUS", "ASUS"], ["DELL", "DELL"], ["POSITIVO", "POSITIVO"], ["MULTILASER", "MULTI"],
  ["KINGSTON", "KINGSTON"], ["SANDISK", "SANDISK"], ["SEAGATE", "SEAGATE"], ["EPSON", "EPSON"], ["CANON", "CANON"],
  ["JBL", "JBL"], ["EDIFIER", "EDIFIER"], ["QCY", "QCY"], ["ANKER", "ANKER"], ["BASEUS", "BASEUS"], ["SONY", "SONY"], ["AOC", "AOC"], ["TCL", "TCL"], ["LG", "LG"],
  ["OSTER", "OSTER"], ["ARNO", "ARNO"], ["WAP", "WAP"], ["TRAMONTINA", "TRAMONTINA"], ["BRINOX", "BRINOX"], ["ROCHEDO", "ROCHEDO"], ["MIDEA", "MIDEA"], ["CONSUL", "CONSUL"],
  ["CADENCE", "CADENCE"], ["MALLORY", "MALLORY"], ["MUELLER", "MUELLER"], ["SUGGAR", "SUGGAR"], ["ELGIN", "ELGIN"], ["AGRATTO", "AGRATTO"], ["GREE", "GREE"], ["HISENSE", "HISENSE"],
  ["ADIDAS", "ADIDAS"], ["NIKE", "NIKE"], ["PUMA", "PUMA"], ["MIZUNO", "MIZUNO"], ["ASICS", "ASICS"], ["OLYMPIKUS", "OLYMPIKUS"], ["VANS", "VANS"], ["CONVERSE", "CONVERSE"], ["HAVAIANAS", "HAVAIANAS"],
  ["NATURA", "NATURA"], ["AVON", "AVON"], ["EUDORA", "EUDORA"], ["LOREAL", "L'ORÉAL"], ["NIVEA", "NIVEA"], ["DOVE", "DOVE"], ["PANTENE", "PANTENE"], ["WELLA", "WELLA"], ["TRUSS", "TRUSS"],
  ["LEGO", "LEGO"], ["MATTEL", "MATTEL"], ["HASBRO", "HASBRO"], ["HOT WHEELS", "HOT WHEELS"], ["NERF", "NERF"],
  ["CASIO", "CASIO"], ["TECHNOS", "TECHNOS"], ["ORIENT", "ORIENT"], ["GARMIN", "GARMIN"], ["AMAZFIT", "AMAZFIT"], ["HUAWEI", "HUAWEI"], ["MORMAII", "MORMAII"], ["SECULUS", "SECULUS"], ["LINCE", "LINCE"],
  ["STANLEY", "STANLEY"], ["VONDER", "VONDER"], ["BOSCH", "BOSCH"], ["MAKITA", "MAKITA"], ["DEWALT", "DEWALT"], ["KARCHER", "KÄRCHER"],
  ["GOPRO", "GOPRO"], ["DJI", "DJI"], ["MAX TITANIUM", "MAX TITANIUM"], ["INTEGRALMEDICA", "INTEGRALMÉDICA"], ["GROWTH", "GROWTH"],
  ["NESTLE", "NESTLÉ"], ["LACTA", "LACTA"], ["GAROTO", "GAROTO"], ["3 CORACOES", "3 CORAÇÕES"],
  ["COCA COLA", "COCA-COLA"], ["COCA-COLA", "COCA-COLA"], ["PEPSI", "PEPSI"], ["RED BULL", "RED BULL"], ["MONSTER", "MONSTER"], ["HEINEKEN", "HEINEKEN"], ["BRAHMA", "BRAHMA"], ["SKOL", "SKOL"],
  ["JACK DANIELS", "JACK DANIEL'S"], ["JOHNNIE WALKER", "JOHNNIE WALKER"], ["CHIVAS", "CHIVAS REGAL"], ["BALLANTINES", "BALLANTINE'S"], ["ABSOLUT", "ABSOLUT"], ["TANQUERAY", "TANQUERAY"],
  ["COLGATE", "COLGATE"], ["ORAL B", "ORAL-B"], ["ORAL-B", "ORAL-B"], ["GILLETTE", "GILLETTE"], ["REXONA", "REXONA"], ["NEUTROGENA", "NEUTROGENA"], ["ELSEVE", "ELSEVE"], ["SEDA", "SEDA"], ["HEAD SHOULDERS", "HEAD & SHOULDERS"],
];

function detectarMarca(titulo?: string, texto?: string, categoria?: string) {
  const explicita = primeiroMatch(texto ?? "", [
    /(?:^|\n)[^\n]*?\bMarca\s*[:\-–—]?\s*([^\n|•]{2,50}?)(?=\s+(?:Modelo|Ref(?:er[eê]ncia)?|Cor|Tamanho|Capacidade)\b|$)/i,
  ]);
  if (explicita) return limparMarkdown(explicita).replace(/[;,.]+$/, "").toLocaleUpperCase("pt-BR");

  const tituloNormalizado = normalizarBusca(titulo ?? "");
  for (const [chave, marca] of MARCAS_CONHECIDAS) {
    if (contemTermo(tituloNormalizado, chave)) return marca;
  }

  // Famílias de produto podem indicar a marca, mas só em categorias em que
  // isso é seguro. Ex.: "capa para iPhone" não deve virar marca APPLE.
  if (categoria === "Celulares") {
    if (contemTermo(tituloNormalizado, "IPHONE")) return "APPLE";
    if (contemTermo(tituloNormalizado, "GALAXY")) return "SAMSUNG";
    if (contemTermo(tituloNormalizado, "MOTO G") || contemTermo(tituloNormalizado, "MOTO EDGE")) return "MOTOROLA";
    if (contemTermo(tituloNormalizado, "REDMI")) return "XIAOMI";
    if (contemTermo(tituloNormalizado, "POCO")) return "POCO";
  }
  if (categoria === "Informática" && contemTermo(tituloNormalizado, "MACBOOK")) return "APPLE";
  if (categoria === "TV e Áudio" && contemTermo(tituloNormalizado, "AIRPODS")) return "APPLE";
  if (categoria === "Relógios") {
    if (contemTermo(tituloNormalizado, "APPLE WATCH")) return "APPLE";
    if (contemTermo(tituloNormalizado, "GALAXY WATCH")) return "SAMSUNG";
  }
  return undefined;
}

function limparModeloCandidato(valor: string) {
  let modelo = limparMarkdown(valor).toLocaleUpperCase("pt-BR");
  modelo = modelo
    .replace(/^[\s,:;\-–—]+|[\s,:;\-–—]+$/g, "")
    .replace(/^(?:SMARTPHONE|CELULAR|NOTEBOOK|TENIS|TÊNIS|RELOGIO|RELÓGIO|SMARTWATCH|TV|SMART TV)\s+/i, "")
    .replace(/^(?:\d+(?:[.,]\d+)?\s*(?:GB|TB|MB|L|ML|KG|G|CM|MM)|\d+\s*(?:POLEGADAS?|\"))(?:\s+|$)/i, "")
    .replace(/\s+(?:\d+(?:[.,]\d+)?\s*(?:GB|TB|MB|L|ML|KG|G)|BIVOLT|110V|127V|220V|PRETO|PRETA|BRANCO|BRANCA|AZUL|VERMELHO|VERMELHA|ROSA|VERDE|CINZA|MASCULINO|MASCULINA|FEMININO|FEMININA)(?:\s.*)?$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return modelo;
}

function detectarModelo(titulo?: string, texto?: string, marca?: string, categoria?: string) {
  const explicito = primeiroMatch(texto ?? "", [
    /(?:^|\n)[^\n]*?\bModelo\s*[:\-–—]?\s*([^\n|•]+?)(?=\s+(?:Cor|Tamanho|Capacidade|Voltagem|Preco|Preço)\b|$)/i,
    /(?:^|\n)[^\n]*?\bRef(?:er[eê]ncia)?\.?\s*[:\-–—]?\s*([^\n|•]+?)(?=\s+(?:Cor|Tamanho|Capacidade|Voltagem|Preco|Preço)\b|$)/i,
  ]);
  if (explicito) {
    const limpo = limparModeloCandidato(explicito);
    if (limpo) return limpo;
  }

  const t = limparMarkdown(titulo ?? "").toLocaleUpperCase("pt-BR");
  if (!t) return undefined;

  const padroesConhecidos: RegExp[] = [];
  if (categoria === "Celulares") {
    padroesConhecidos.push(
      /\bIPHONE\s+\d{1,2}(?:\s+(?:PRO\s+MAX|PRO|PLUS|MINI|AIR))?\b/i,
      /\bGALAXY\s+(?:S|A|M|F)\d{1,3}(?:\s*(?:FE|ULTRA|PLUS|\+|5G))?\b/i,
      /\bGALAXY\s+Z\s+(?:FLIP|FOLD)\s*\d{0,2}\b/i,
      /\bMOTO\s+G\d{1,3}(?:\s+(?:POWER|PLAY|PLUS|5G))?\b/i,
      /\bEDGE\s+\d{1,3}(?:\s+(?:PRO|FUSION|NEO|ULTRA))?\b/i,
      /\b(?:REDMI\s+NOTE|REDMI|POCO)\s+[A-Z0-9]+(?:\s+(?:PRO|PLUS|ULTRA|5G|NFC|GT|FE))?\b/i
    );
  }
  if (categoria === "Relógios") {
    padroesConhecidos.push(/\b(?:APPLE\s+WATCH|GALAXY\s+WATCH|MI\s+BAND)\s+[A-Z0-9]+(?:\s+(?:PRO|ULTRA|CLASSIC))?\b/i);
  }
  if (categoria === "TV e Áudio") {
    padroesConhecidos.push(
      /\b(?:TUNE|FLIP|CHARGE|WAVE|LIVE|QUANTUM)\s+[A-Z0-9+\-]+\b/i,
      /\bAIRPODS\s+(?:PRO|MAX)?\s*\d*\b/i
    );
  }
  for (const regex of padroesConhecidos) {
    const match = t.match(regex)?.[0];
    if (match) return limparModeloCandidato(match);
  }

  if (marca) {
    const chavesMarca = MARCAS_CONHECIDAS.filter(([, canonica]) => canonica === marca).map(([chave]) => chave).sort((a, b) => b.length - a.length);
    const tituloNormalizado = normalizarBusca(t);
    for (const chave of chavesMarca) {
      const chaveNormalizada = normalizarBusca(chave);
      const indice = tituloNormalizado.indexOf(chaveNormalizada);
      if (indice < 0) continue;
      const resto = tituloNormalizado.slice(indice + chaveNormalizada.length).trim();
      const candidato = limparModeloCandidato(resto).split(" ").slice(0, 6).join(" ");
      if (!candidato || candidato.length < 2 || candidato.length > 55) continue;
      if (/^(?:ORIGINAL|TRADICIONAL|CLASSICO|CLÁSSICO|ZERO|LIGHT|DIET|KIT|PACK|UNIDADE|UNIDADES|SORTIDO|SORTIDA|MASCULINO|MASCULINA|FEMININO|FEMININA|ADULTO|ADULTA|INFANTIL|PRETO|PRETA|BRANCO|BRANCA|AZUL|ROSA|VERDE|CINZA|VERMELHO|VERMELHA|BIVOLT)$/i.test(candidato)) continue;
      if (/^\d+(?:[.,]\d+)?\s*(?:GB|TB|MB|L|ML|KG|G|CM|MM|W|V)$/i.test(candidato)) continue;
      const temCodigo = /(?=.*[A-Z])(?=.*\d)[A-Z0-9][A-Z0-9+\-]{2,}/.test(candidato);
      const palavras = candidato.split(/\s+/).filter(Boolean);
      const temNomeCurtoDeModelo = palavras.length >= 1 && palavras.length <= 4 && !/^(PRO|PLUS|ULTRA|PRETO|PRETA|BRANCO|BRANCA|AZUL|ROSA|VERDE|CINZA|MASCULINO|MASCULINA|FEMININO|FEMININA|ADULTO|ADULTA|INFANTIL)$/i.test(candidato);
      if (temCodigo || temNomeCurtoDeModelo) return candidato;
    }
  }

  if (!marca) return undefined;

  const codigos = t.match(/\b(?=[A-Z0-9+\-]{3,}\b)(?=[A-Z0-9+\-]*[A-Z])(?=[A-Z0-9+\-]*\d)[A-Z0-9][A-Z0-9+\-]*\b/g) ?? [];
  const ignorar = /^(?:\d+(?:GB|TB|MB|W|V|HZ)|\d{3,4}P|4K|8K|5G|2K)$/i;
  const codigo = codigos.find((item) => !ignorar.test(item));
  return codigo ? limparModeloCandidato(codigo) : undefined;
}

function detectarTitulo(texto: string, loja?: string) {
  const tituloExplicito = primeiroMatch(texto, [
    /(?:^|\n)\s*(?:NOME\s+(?:DO\s+)?PRODUTO|PRODUTO|ITEM|T[IÍ]TULO(?:\s+DO\s+PRODUTO)?|OFERTA)\s*[:\-–—]\s*([^\n]{6,180})/i,
  ]);
  if (tituloExplicito && !/R\$\s*\d/i.test(tituloExplicito)) {
    return limparMarkdown(tituloExplicito).replace(/[;,.]+$/, "");
  }

  const linhas = texto
    .split(/\r?\n/)
    .map(limparMarkdown)
    .filter(Boolean)
    .filter((linha) => !/^https?:\/\//i.test(linha));

  const deveIgnorar = (linha: string) => {
    const l = linha.toLocaleUpperCase("pt-BR");

    if (/^(DE|POR)\s*:?\s*R?\$?/i.test(linha)) return true;
    if (/R\$\s*\d/.test(linha)) return true;
    if (/^CUPOM\b/i.test(linha)) return true;
    if (/^(?:LOJA|SITE)(?:\s+OFICIAL)?(?:\b|:)|^VENDID[OA]\s+POR\b/i.test(linha)) return true;
    if (/^(CATEGORIA|MARCA|MODELO|COR|TAMANHO|TAM\.?|SIZE|NUMERA[CÇ][AÃ]O|CAPACIDADE|VOLTAGEM|REFER[EÊ]NCIA)\b/i.test(linha)) return true;
    if (/^(OBS(?:ERVA[CÇ][AÃ]O)?(?:\s+DO\s+PRE[CÇ]O)?|CONDI[CÇ][AÃ]O\s+DO\s+PRE[CÇ]O|PARCELAMENTO|PARCELAS?|PRE[CÇ]O\s+(?:ATUAL|ANTIGO|FINAL|PARCELADO)|VALIDADE|ESTOQUE)\b/i.test(linha)) return true;
    if (/^COMPRE\s+AQUI\b/i.test(linha)) return true;
    if (/^VAGAS\s+NO\s+GRUPO\b/i.test(linha)) return true;
    if (/^FRETE\b/i.test(linha)) return true;
    if (/^(?:OU\s+EM|EM\s+AT[EÉ]\s+\d+\s*[X×]|TOTAL\s+PARCELADO|VENDIDO\s+E\s+ENTREGUE|CONFIRA\s+AQUI|VALIDO\s+ATE|LINK\s+DO\s+GRUPO|PAGAMENTO)\b/i.test(linha)) return true;
    if (/^OFERTA$/i.test(linha)) return true;

    // Avisos/rodapés comuns dos textos prontos nunca devem virar título.
    if (
      l.includes("SUJEIT") ||
      l.includes("CONDIÇÕES DE PAGAMENTO") ||
      l.includes("CONDICOES DE PAGAMENTO") ||
      l.includes("DISPONIBILIDADE") ||
      l.includes("ESTOQUE SUJEITO") ||
      l.includes("GRUPO DO WHATSAPP") ||
      l.includes("ACHADOSDOALE.COM/GRUPO")
    ) {
      return true;
    }

    if (loja && l === loja.toLocaleUpperCase("pt-BR")) return true;
    if (linha.length < 8 || linha.length > 150) return true;
    return false;
  };

  const candidatos = linhas.filter((linha) => !deveIgnorar(linha));
  if (!candidatos.length) return undefined;

  // Nos modelos usados no painel, o nome comercial da loja costuma vir
  // imediatamente antes do nome exato do produto. Essa linha tem prioridade
  // sobre chamadas publicitárias como "NO PRECINHO" ou "EM OFERTA".
  if (loja) {
    const lojaUpper = loja.toLocaleUpperCase("pt-BR");
    // Prefira a linha declarada da loja; uma chamada como "ADIDAS CAMPUS"
    // pode conter a marca antes da linha "LOJA OFICIAL ADIDAS".
    const indiceLojaDeclarada = linhas.findIndex((linha) =>
      /^(?:LOJA|SITE)(?:\s+OFICIAL)?\b/i.test(linha) &&
      linha.toLocaleUpperCase("pt-BR").includes(lojaUpper)
    );
    const indiceLoja = indiceLojaDeclarada >= 0 ? indiceLojaDeclarada : linhas.findIndex((linha) => {
      const l = linha.toLocaleUpperCase("pt-BR");
      return l === lojaUpper || l.includes(lojaUpper);
    });

    if (indiceLoja >= 0) {
      for (let i = indiceLoja + 1; i < Math.min(linhas.length, indiceLoja + 4); i += 1) {
        const linha = linhas[i];
        if (!deveIgnorar(linha)) return linha;
      }
    }
  }

  // Como fallback, reduz a pontuação de chamadas promocionais e favorece
  // nomes com características concretas de produto (marca/modelo/medidas).
  const pontuar = (linha: string) => {
    const l = linha.toLocaleUpperCase("pt-BR");
    let pontos = Math.min(linha.length, 100);

    if (/\b(NO PRECINHO|EM OFERTA|PROMOÇÃO|PROMOCAO|ACHADINHO|CORRE|APROVEITE)\b/.test(l)) {
      pontos -= 150;
    }
    if (/\b\d+(?:[.,]\d+)?\s*(W|V|L|ML|KG|GB|TB|CM|MM|UN|UNIDADES?)\b/.test(l)) {
      pontos += 25;
    }
    if (/\b(?:FONE|KIT|SMARTPHONE|NOTEBOOK|TENIS|TÊNIS|PANELA|SABONETE|CAMISETA|PERFUME)\b/.test(l)) pontos += 12;
    if (/\b(MASCULIN[AO]|FEMININ[AO]|BRANCO|BRANCA|PRETO|PRETA|BIVOLT|DRY-FIT|ULTRA|PRO|PLUS)\b/.test(l)) {
      pontos += 15;
    }

    return pontos;
  };

  return [...candidatos].sort((a, b) => pontuar(b) - pontuar(a))[0];
}


function detectarTamanho(texto: string, titulo?: string) {
  const base = `${titulo ?? ""}\n${texto}`.replace(/\u00A0/g, " ").replace(/[\*_~`]/g, " ");

  // Lista de numerações, inclusive com emoji/Markdown antes do rótulo.
  // Ex.: "📏 Tamanhos disponíveis: *36 ao 38 e 41*, conforme estoque".
  const linhaDeTamanhos = base.split(/\r?\n/).find((linha) =>
    /\b(?:TAMANHOS?|NUMERA[CÇ][AÃ]O|TAM\.?|SIZE)\s+(?:DISPON[IÍ]VEIS?\s*)?[:\-–—]?/i.test(linha)
  );
  if (linhaDeTamanhos) {
    const lista = linhaDeTamanhos.match(
      /\b(?:TAMANHOS?|NUMERA[CÇ][AÃ]O|TAM\.?|SIZE)\s*(?:DISPON[IÍ]VEIS?\s*)?[:\-–—]?\s*([0-9]{1,3}(?:\s*(?:AO|A|AT[EÉ]|E|,|\/|-)\s*[0-9]{1,3}){0,12}|(?:PP|P|M|G|GG|XG|XGG|XXG|XXGG)(?:\s*(?:AO|A|E|,|\/|-)\s*(?:PP|P|M|G|GG|XG|XGG|XXG|XXGG)){0,12})/i
    )?.[1];
    if (lista) return limparMarkdown(lista).toLocaleUpperCase("pt-BR");
  }

  const explicito = primeiroMatch(base, [
    /(?:^|\n)\s*(?:TAMANHO|TAM\.?|SIZE|NUMERA[CÇ][AÃ]O|N[ÚU]MERO|N[º°])\s*[:\-–—]?\s*([^\n|•]{1,30})/i,
  ]);
  if (explicito) {
    const limpo = limparMarkdown(explicito)
      .replace(/[;,.]+$/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (limpo) return limpo.toLocaleUpperCase("pt-BR");
  }

  // Também aceita o tamanho embutido no nome do produto, por exemplo:
  // "Tênis Nike nº 42", "Camiseta tam G" e "Calça tamanho 38 ao 44".
  const tamanhoNoMeioDaLinha = base.match(
    /\b(?:TAMANHO|TAM\.?|SIZE|NUMERA[CÇ][AÃ]O|N[ÚU]MERO|N[º°])\s*[:\-–—]?\s*((?:PP|P|M|G|GG|XG|XGG|XXG|XXGG|\d{1,3})(?:\s*(?:,|\/|A|AO|AT[EÉ]|-)\s*(?:PP|P|M|G|GG|XG|XGG|XXG|XXGG|\d{1,3})){0,8})\b/i
  )?.[1];
  if (tamanhoNoMeioDaLinha) {
    return limparMarkdown(tamanhoNoMeioDaLinha).toLocaleUpperCase("pt-BR");
  }

  const lista = base.match(
    /\b(?:TAMANHOS?|TAM\.?|NUMERA[CÇ][AÃ]O)\s*(?:DISPON[IÍ]VEIS?)?\s*[:\-–—]?\s*((?:PP|P|M|G|GG|XG|XGG|XXG|XXGG|\d{2})(?:\s*(?:,|\/|A|AO|AT[EÉ]|-)\s*(?:PP|P|M|G|GG|XG|XGG|XXG|XXGG|\d{2})){0,8})/i
  )?.[1];
  if (lista) return limparMarkdown(lista).toLocaleUpperCase("pt-BR");

  const dimensao = base.match(
    /\b(\d+(?:[.,]\d+)?\s*[xX]\s*\d+(?:[.,]\d+)?(?:\s*[xX]\s*\d+(?:[.,]\d+)?)?\s*(?:MM|CM|M))\b/i
  )?.[1];
  if (dimensao) return dimensao.replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");

  return undefined;
}


function detectarCupomOferta(texto: string) {
  // Se o próprio texto disser que não precisa de cupom, respeita isso.
  if (
    /\b(?:sem\s+(?:necessidade\s+de\s+)?cupom|n[aã]o\s+(?:precisa|necessita|tem)\s+(?:de\s+)?cupom|cupom\s+n[aã]o\s+necess[aá]rio|dispensa\s+cupom)\b/i.test(
      texto
    )
  ) {
    return "";
  }

  // Remove apenas marcações visuais para aceitar formatos comuns como:
  // "Cupom: *QUEIMADEESTOQUE2109*", "CUPOM - ABC123" e
  // "Use o cupom ABC123".
  const textoLimpo = texto
    .replace(/[\*_~`]/g, " ")
    .replace(/[\uFE0E\uFE0F\u200B-\u200D\u2060]/g, " ");

  const regexes = [
    /\b(?:use\s+(?:o\s+)?)?cupom\s*[:\-–—]\s*([A-Z0-9][A-Z0-9_\-]{3,39})(?=\s|$|[^A-Z0-9_\-])/i,
    /\buse\s+(?:o\s+)?cupom\s+([A-Z0-9][A-Z0-9_\-]{3,39})(?=\s|$|[^A-Z0-9_\-])/i,
    /\bcupom\s+([A-Z0-9][A-Z0-9_\-]{3,39})(?=\s|$|[^A-Z0-9_\-])/i,
  ];

  const termosGenericos = new Set([
    "DESCONTO",
    "VALIDO",
    "VÁLIDO",
    "APLICAVEL",
    "APLICÁVEL",
    "PESSOAL",
    "EXCLUSIVO",
    "PROMOCAO",
    "PROMOÇÃO",
    // "CUPOM: RESGATE OS CUPONS NA PÁGINA" é uma instrução, não um código.
    "RESGATE",
    "RESGATAR",
    "AQUI",
  ]);

  for (const regex of regexes) {
    const match = textoLimpo.match(regex);
    const candidato = match?.[1]?.trim().toLocaleUpperCase("pt-BR");
    if (candidato && !termosGenericos.has(candidato)) return candidato;
  }

  return undefined;
}

export function interpretarTextoOferta(textoOriginal: string): ResultadoLeituraOferta {
  const texto = normalizarEntrada(textoOriginal);
  const valores: Partial<OfertaFormValues> = {};
  const detectados: string[] = [];

  const loja = detectarLoja(texto);
  if (loja) {
    valores.loja = loja;
    detectados.push("loja");
  }

  const titulo = detectarTitulo(texto, loja);
  if (titulo) {
    valores.titulo = titulo.toLocaleUpperCase("pt-BR");
    detectados.push("produto");
  }

  const categoria = detectarCategoria(texto, titulo);
  if (categoria) {
    valores.categoria = categoria;
    detectados.push("categoria");
  }

  const marca = detectarMarca(titulo, texto, categoria);
  if (marca) {
    valores.marca = marca;
    detectados.push("marca");
  }

  const modelo = detectarModelo(titulo, texto, marca, categoria);
  if (modelo) {
    valores.modelo = modelo;
    detectados.push("modelo");
  }

  // Analisa cada linha independentemente, sem misturar valores de parcelamento.
  const linhasPreco = texto.split("\n").map((linha) => limparMarkdown(linha)).filter(Boolean);
  const extrair = (padroes: RegExp[]) => {
    for (const padrao of padroes) {
      for (const linha of linhasPreco) {
        const match = linha.match(padrao);
        if (match?.[1]) return moedaParaNumero(match[1]);
      }
    }
    return undefined;
  };
  const moeda = String.raw`R\s*\$\s*(${VALOR_BR})`;
  const precoAntigo = extrair([
    new RegExp(String.raw`\b(?:DE|ERA|ANTES|PRE[CÇ]O\s+ANTIGO)\s*[:\-–—]?\s*${moeda}`, "i"),
  ]);
  if (precoAntigo != null) { valores.precoAntigo = precoAntigo; detectados.push("preço antigo"); }
  const precoPix = extrair([
    new RegExp(String.raw`\b(?:PRE[CÇ]O\s+(?:NO\s+)?)?PIX\s*[:\-–—]?\s*(?:POR\s*)?${moeda}`, "i"),
    new RegExp(String.raw`\b(?:POR|AGORA)\s*[:\-–—]?\s*${moeda}\s*(?:NO\s+PIX|[ÀA]\s+VISTA)\b`, "i"),
    new RegExp(String.raw`${moeda}\s*(?:NO\s+PIX|[ÀA]\s+VISTA)\b`, "i"),
  ]);
  if (precoPix != null) { valores.precoPix = precoPix; detectados.push("preço no Pix"); }
  const precoAtual = extrair([
    new RegExp(String.raw`\bPRE[CÇ]O\s+(?:ATUAL|FINAL|PARCELADO)\s*[:\-–—]?\s*${moeda}`, "i"),
    new RegExp(String.raw`\b(?:POR|AGORA)\s*[:\-–—]?\s*${moeda}(?![\d,.])(?!\s*(?:NO\s+PIX|[ÀA]\s+VISTA))`, "i"),
  ]);
  if (precoAtual != null) { valores.precoAtual = precoAtual; detectados.push("preço atual"); }
  // Primeiro encontra a parcela, depois interpreta juros só na própria linha.
  const linhaParcelas = linhasPreco.find((linha) => /\b\d{1,2}\s*(?:x|×|vezes|parcelas)\b/i.test(linha));
  const mParcelas = linhaParcelas?.match(/\b(\d{1,2})\s*(?:x|×|vezes|parcelas)\s*(?:de\s*)?(?:aproximadamente\s*)?R\s*\$\s*([\d.]+(?:,\d{1,2})?)/i);
  const mQuantidade = linhaParcelas?.match(/\b(\d{1,2})\s*(?:x|×|vezes|parcelas)\b/i);
  const quantidade = Number((mParcelas ?? mQuantidade)?.[1] || 0);
  const parcela = mParcelas ? moedaParaNumero(mParcelas[2]) : undefined;
  const semJuros = Boolean(linhaParcelas && /\b(?:sem\s+juros|s\s*\/\s*juros)\b/i.test(linhaParcelas));
  const comJuros = Boolean(linhaParcelas && /\b(?:com\s+juros|c\s*\/\s*juros)\b/i.test(linhaParcelas));
  const totalDeclarado = extrair([new RegExp(String.raw`\b(?:TOTAL\s+PARCELADO|VALOR\s+TOTAL\s+PARCELADO)\s*[:\-–—]?\s*${moeda}`, "i")]);
  if (quantidade > 0) {
    valores.ofereceParcelamento = true;
    valores.parcelas = quantidade;
    valores.parcelamentoSemJuros = semJuros;
    if (parcela != null) valores.valorParcela = parcela;
    const base = precoAtual ?? precoPix;
    if (semJuros && parcela == null && base != null) {
      valores.valorParcela = Math.round((base / quantidade) * 100) / 100;
    }
    if (parcela != null) {
      const total = Math.round(quantidade * parcela * 100) / 100;
      if (comJuros) {
        valores.precoAtual = total;
      } else if (semJuros && precoAtual == null) {
        valores.precoAtual = total;
      }
    }
    if (!semJuros && !comJuros) detectados.push("juros não informados — conferir");
    detectados.push("parcelamento");
  }
  if (totalDeclarado != null && !comJuros) valores.precoAtual = totalDeclarado;

  const urls = Array.from(texto.matchAll(/https?:\/\/[^\s)\]}]+/gi)).map((m) =>
    m[0].replace(/[.,;]+$/, "")
  );
  const resgateShopee = ehLojaShopee(loja) ? detectarResgateShopee(texto) : undefined;
  if (resgateShopee?.link) valores.linkCupom = resgateShopee.link;
  if (resgateShopee?.pedeResgate) detectados.push("resgate de cupom da Shopee");
  // O link de resgate pode vir antes do link do produto e não pode ocupar o lugar dele.
  const linkProduto = urls.find((url) => !/achadosdoale\.com\/grupo/i.test(url) && url !== resgateShopee?.link);
  if (linkProduto) {
    valores.linkProduto = linkProduto;
    detectados.push("link do produto");
  }

  const voltagem = primeiroMatch(texto, [/(?:voltagem|tensão|tensao)\s*(?:de\s*)?(BIVOLT|110\s*V|127\s*V|220\s*V)/i, /\b(BIVOLT|110V|127V|220V)\b/i]);
  if (voltagem) {
    valores.voltagem = voltagem.toLocaleUpperCase("pt-BR").replace(/\s+/g, "");
    detectados.push("voltagem");
  }

  const cor = primeiroMatch(texto, [
    /(?:^|\n)[^\n]*?\bCor\s*[:\-–—]?\s*([^\n|•]{2,50})/i,
  ]);
  if (cor) {
    valores.cor = limparMarkdown(cor).replace(/[;,.]+$/, "").toLocaleUpperCase("pt-BR");
    detectados.push("cor");
  }

  const tamanho = detectarTamanho(texto, titulo);
  if (tamanho) {
    valores.tamanho = tamanho;
    detectados.push("tamanho");
  }

  const capacidade = primeiroMatch(`${titulo ?? ""}\n${texto}`, [/\b(\d+(?:[.,]\d+)?\s*(?:L|ML|KG|GB|TB))\b/i]);
  if (capacidade) {
    valores.capacidade = capacidade.toLocaleUpperCase("pt-BR").replace(/\s+/g, " ");
    detectados.push("capacidade");
  }

  const observacaoPreco = primeiroMatch(texto, [
    /(?:^|\n)\s*(?:OBS(?:ERVA[CÇ][AÃ]O)?(?:\s+DO\s+PRE[CÇ]O)?|CONDI[CÇ][AÃ]O\s+DO\s+PRE[CÇ]O)\s*[:\-–—]\s*([^\n]{3,140})/i,
  ]);
  if (observacaoPreco) {
    valores.precoObservacao = limparMarkdown(observacaoPreco).toLocaleUpperCase("pt-BR");
    detectados.push("observação do preço");
  }

  const cupom = detectarCupomOferta(texto);
  if (cupom !== undefined) {
    valores.cupom = cupom;
    detectados.push(cupom ? "cupom" : "sem cupom");
  }

  if (/frete\s+grátis|frete\s+gratis/i.test(texto)) {
    valores.freteGratis = true;
    const linhaFrete = texto
      .split(/\r?\n/)
      .map(limparMarkdown)
      .find((linha) => /frete/i.test(linha));
    if (linhaFrete && /(meli\+|prime|assinante|acima de|regi)/i.test(linhaFrete)) {
      valores.freteCondicao = linhaFrete.toLocaleUpperCase("pt-BR");
    }
    detectados.push("frete");
  }

  const validadeBr = texto.match(/\b(?:validade|v[aá]lido\s+at[eé]|expira\s+em)[^\n]{0,35}?(\d{1,2})\/(\d{1,2})\/(\d{4})\b/i)
    ?? texto.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  const validadeIso = texto.match(/\b(?:validade|v[aá]lido\s+at[eé]|expira\s+em)[^\n]{0,35}?(\d{4})-(\d{2})-(\d{2})\b/i);
  if (validadeBr) {
    valores.validadePromocao = [validadeBr[3], validadeBr[2].padStart(2, '0'), validadeBr[1].padStart(2, '0')].join('-');
    detectados.push("validade");
  } else if (validadeIso) {
    valores.validadePromocao = [validadeIso[1], validadeIso[2], validadeIso[3]].join('-');
    detectados.push("validade");
  }

  valores.textoPublicacao = textoOriginal;

  return {
    valores,
    camposDetectados: detectados,
    usarLinkResgatePadrao: Boolean(resgateShopee?.pedeResgate && !resgateShopee.link),
  };
}
