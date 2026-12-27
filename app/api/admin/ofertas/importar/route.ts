import { NextResponse } from "next/server";
import { autenticarAdminPorBearer } from "@/lib/admin-bearer";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { CACHE_FOTO_OFERTA, reduzirImagem } from "@/lib/reduzir-imagem";
import { interpretarTextoOferta } from "@/lib/parse-oferta-texto";
import { CATEGORIAS_ADMIN } from "@/lib/mock-data";
import { garantirTagAmazon } from "@/lib/amazon-affiliate";
import { salvarNovaOferta } from "@/lib/offers-repo";
import { codigoCurtoDaOferta } from "@/lib/oferta-share";
import { URL_SITE } from "@/lib/seo-brand";
import { detectarResgateShopee, ehLojaShopee, textoComResgateShopee } from "@/lib/cupom-shopee";
import { obterLinkResgateShopee } from "@/lib/cupom-shopee-config";
import type { OfertaFormValues } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/ofertas/importar
 * Cadastra e publica uma oferta SEM abrir o formulário do painel (usado pelo agente).
 *
 * Cabeçalho:  Authorization: Bearer <token de login do administrador>
 * Corpo JSON: {
 *   texto        (obrigatório) texto da oferta, como seria colado no formulário,
 *   titulo?      nome correto do produto (sobrepõe o que o leitor de texto achar),
 *   categoria?   uma das categorias do painel (se não vier ou for inválida, usa a lida do texto; sem pista: "Diversos"),
 *   loja?, linkProduto?, bebidaAlcoolica?,
 *   imagemBase64? + imagemMime?   foto enviada pelo agente (JPG/PNG/WEBP/AVIF/GIF até 8 MB), ou
 *   imagemUrl?                    endereço https de uma foto já hospedada,
 *   status?      "publicada" (padrão) ou "rascunho"
 * }
 * Resposta 200: { ok, duplicada, id, slug, codigo, urlCurta, categoria, oferta: <linha completa do banco> }
 * Shopee: quando o texto traz o link de resgate de cupom, ou manda resgatar cupons, a oferta é gravada com link_cupom
 * e o texto ganha esse link depois do link do produto. Para postar no canal, use oferta.texto_publicacao da resposta,
 * e não o texto enviado.
 * Erros: 401 sem login/sem permissão · 400 corpo inválido · 422 faltou dado (campo "erro" explica) · 500 falha ao gravar.
 */

const FORMATOS: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "image/gif": "gif",
};
const LIMITE_IMAGEM = 8 * 1024 * 1024;
const JANELA_DUPLICADA_MS = 10 * 60 * 1000;
const CATEGORIA_SEM_PISTA = "Diversos";

const caixaAlta = (v?: string) => (v || "").toLocaleUpperCase("pt-BR");
const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const httpsValida = (v: string) => { try { return new URL(v).protocol === "https:"; } catch { return false; } };

function recusa(status: number, erro: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, erro, ...extra }, { status });
}

export async function POST(req: Request) {
  const usuario = await autenticarAdminPorBearer(req);
  if (!usuario) return recusa(401, "Acesso não autorizado (token inválido, vencido ou sem permissão de administrador).");

  let corpo: Record<string, unknown>;
  try { corpo = await req.json(); } catch { return recusa(400, "O corpo da requisição precisa ser um JSON."); }

  const textoOferta = texto(corpo.texto);
  if (!textoOferta) return recusa(400, "Envie o campo \"texto\" com a oferta completa.");

  // 1) Mesma leitura do botão "Reprocessar" do formulário.
  const lido = interpretarTextoOferta(textoOferta).valores;
  const titulo = caixaAlta(texto(corpo.titulo) || lido.titulo);
  const loja = texto(corpo.loja) || lido.loja || "";
  const linkProduto = garantirTagAmazon(texto(corpo.linkProduto) || lido.linkProduto || "");
  const pedida = texto(corpo.categoria);
  const categoria = CATEGORIAS_ADMIN.includes(pedida) ? pedida
    : (lido.categoria && String(lido.categoria).trim()) || CATEGORIA_SEM_PISTA;

  const faltando: string[] = [];
  if (!titulo) faltando.push("título");
  if (!loja) faltando.push("loja");
  if (!linkProduto) faltando.push("link do produto");
  if (faltando.length) return recusa(422, `Informe ${faltando.join(", ")} (o texto não trouxe).`, { campos: faltando });

  const supabase = criarClienteAdmin();

  // 2) Segurança contra repetição: se uma tentativa anterior chegou a gravar (ex.: a resposta se perdeu),
  //    devolve a mesma oferta em vez de criar outra igual.
  const desde = new Date(Date.now() - JANELA_DUPLICADA_MS).toISOString();
  const { data: igual } = await supabase.from("offers").select("*")
    .eq("link_produto", linkProduto).gte("criado_em", desde).order("criado_em", { ascending: false }).limit(1).maybeSingle();
  if (igual) return NextResponse.json(resposta(igual, true));

  // 3) Foto: enviada pelo agente (vai para o nosso armazenamento, como no painel) ou endereço https.
  let imagemPrincipal = "";
  const b64 = texto(corpo.imagemBase64);
  if (b64) {
    const mime = texto(corpo.imagemMime).toLowerCase();
    const extensao = FORMATOS[mime];
    const bytes = Buffer.from(b64, "base64");
    if (!extensao || !bytes.length || bytes.length > LIMITE_IMAGEM) {
      return recusa(422, "Foto inválida: use JPG, PNG, WEBP, AVIF ou GIF de até 8 MB.", { campos: ["imagem"] });
    }
    const foto = await reduzirImagem({ bytes, tipo: mime, extensao });
    const nome = `produtos/${crypto.randomUUID()}.${foto.extensao}`;
    const { error } = await supabase.storage.from("ofertas").upload(nome, foto.bytes, { contentType: foto.tipo, cacheControl: CACHE_FOTO_OFERTA, upsert: false });
    if (error) { console.error("importar: upload da foto falhou", error); return recusa(500, "Falha ao enviar a foto ao armazenamento."); }
    const { data } = supabase.storage.from("ofertas").getPublicUrl(nome);
    imagemPrincipal = data.publicUrl || "";
  } else if (texto(corpo.imagemUrl)) {
    if (!httpsValida(texto(corpo.imagemUrl))) return recusa(422, "O endereço da foto precisa ser https.", { campos: ["imagem"] });
    imagemPrincipal = texto(corpo.imagemUrl);
  }

  // 4) Resgate de cupom da Shopee: link do texto ou, se ele só manda resgatar, o link padrão do painel.
  let linkCupom = lido.linkCupom;
  if (ehLojaShopee(loja) && !linkCupom) {
    const resgate = detectarResgateShopee(textoOferta);
    linkCupom = resgate.link ?? (resgate.pedeResgate ? await obterLinkResgateShopee(supabase) : undefined);
  }

  // 5) Grava (mesma função do formulário).
  const status = corpo.status === "rascunho" ? "rascunho" : "publicada";
  const valores = {
    ...lido,
    titulo,
    loja,
    categoria,
    linkProduto,
    linkCupom,
    marca: caixaAlta(lido.marca),
    modelo: caixaAlta(lido.modelo),
    cupom: caixaAlta(lido.cupom),
    cupomDescricao: caixaAlta(lido.cupomDescricao),
    freteCondicao: caixaAlta(lido.freteCondicao),
    voltagem: caixaAlta(lido.voltagem),
    cor: caixaAlta(lido.cor),
    tamanho: caixaAlta(lido.tamanho),
    capacidade: caixaAlta(lido.capacidade),
    precoObservacao: caixaAlta(lido.precoObservacao),
    textoOriginal: textoOferta,
    textoPublicacao: textoComResgateShopee(textoOferta, { loja, linkCupom, linkProduto }),
    imagemPrincipal,
    bebidaAlcoolica: categoria === "Bebidas" && corpo.bebidaAlcoolica === true,
    destaqueImperdivel: false,
    destaqueAte: "",
    agendadoPara: "",
    status,
  } as OfertaFormValues;

  try {
    const criada = await salvarNovaOferta(supabase, valores);
    const { data: linha, error } = await supabase.from("offers").select("*").eq("id", criada.id).single();
    if (error || !linha) throw error || new Error("oferta gravada, mas não consegui relê-la");
    return NextResponse.json(resposta(linha, false));
  } catch (erro) {
    console.error("importar: gravação falhou", erro);
    const msg = erro instanceof Error ? erro.message : "";
    return recusa(500, "Não foi possível salvar a oferta no banco" + (msg ? `: ${msg}` : "."));
  }
}

function resposta(linha: any, duplicada: boolean) {
  const codigo = codigoCurtoDaOferta(String(linha.slug || ""));
  return { ok: true, duplicada, id: linha.id, slug: linha.slug, codigo, urlCurta: `${URL_SITE}/p/${codigo}`, categoria: linha.categoria, oferta: linha };
}
