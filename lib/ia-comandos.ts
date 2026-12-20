import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CATEGORIAS_ADMIN, LOJAS_AFILIADAS } from "@/lib/mock-data";

/**
 * Comandos de IA do painel administrativo.
 *
 * A IA NUNCA mexe no banco sozinha: ela só traduz o pedido em português para
 * um filtro (o "plano"). O servidor usa esse filtro para montar a prévia, o
 * administrador confere a lista e só então confirma a ação. Ações possíveis
 * são todas reversíveis (arquivar / restaurar / expirar); excluir não existe aqui.
 */

export const MODELO_IA = "claude-opus-5-5";
const FUSO = "America/Sao_Paulo";
const OFFSET_BRASILIA = "-03:00"; // Brasil sem horário de verão desde 2019.

export type AlvoComando = "ofertas" | "cupons";
export type AcaoComando = "arquivar" | "restaurar" | "expirar";

export type PlanoComando = {
  alvo: AlvoComando;
  acao: AcaoComando | "nenhuma";
  campoData: "publicacao" | "cadastro" | "validade";
  desdeData: string | null;
  ateData: string | null;
  status: string[];
  loja: string | null;
  categoria: string | null;
  texto: string | null;
  resumo: string;
  pergunta: string | null;
};

export type ItemPrevia = {
  id: string;
  titulo: string;
  detalhe: string;
  data: string | null;
  status: string;
  imagem: string | null;
};

export const STATUS_OFERTA = [
  "rascunho", "pronta_para_revisar", "aprovada", "publicada",
  "enviada_whatsapp", "agendada", "expirada", "arquivada",
] as const;
const STATUS_CUPOM = ["ativo", "vencido", "arquivado"] as const;

const ESQUEMA_PLANO = {
  type: "object",
  additionalProperties: false,
  required: ["alvo", "acao", "campoData", "desdeData", "ateData", "status", "loja", "categoria", "texto", "resumo", "pergunta"],
  properties: {
    alvo: { type: "string", enum: ["ofertas", "cupons"] },
    acao: { type: "string", enum: ["arquivar", "restaurar", "expirar", "nenhuma"] },
    campoData: { type: "string", enum: ["publicacao", "cadastro", "validade"] },
    desdeData: { type: ["string", "null"], description: "AAAA-MM-DD, inclusiva, horário de Brasília" },
    ateData: { type: ["string", "null"], description: "AAAA-MM-DD, inclusiva, horário de Brasília" },
    status: { type: "array", items: { type: "string", enum: [...STATUS_OFERTA, ...STATUS_CUPOM] } },
    loja: { type: ["string", "null"] },
    categoria: { type: ["string", "null"] },
    texto: { type: ["string", "null"] },
    resumo: { type: "string" },
    pergunta: { type: ["string", "null"] },
  },
} as const;

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Data de hoje em Brasília (AAAA-MM-DD) e um calendário dos últimos 45 dias com dia da semana. */
function calendarioBrasilia(agora = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
  const hoje = fmt.format(agora);
  const base = new Date(`${hoje}T12:00:00Z`);
  const linhas: string[] = [];
  for (let i = 0; i <= 45; i++) {
    const d = new Date(base.getTime() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    linhas.push(`${iso} ${DIAS[d.getUTCDay()]}${i === 0 ? " (HOJE)" : i === 1 ? " (ontem)" : ""}`);
  }
  return { hoje, calendario: linhas.join("\n") };
}

const INSTRUCOES = `Você traduz comandos do dono do site "Achados do Alê" (ofertas e cupons de lojas) em um filtro estruturado. Você não executa nada: o painel mostra a lista encontrada e o dono confirma antes de qualquer mudança.

Regras:
- alvo: "ofertas" (padrão) ou "cupons", conforme o pedido. Se o comando vier da tela de cupons e não disser o alvo, use "cupons".
- acao: "arquivar" (esconder do site, reversível), "restaurar" (tirar do arquivo e voltar ao ar), "expirar" (só ofertas: continua no site em cinza, como encerrada). Pedidos de excluir/apagar/deletar viram "arquivar" e o resumo avisa que pelo painel de IA só arquivamos, porque dá para desfazer. Se o pedido não for sobre isso (ex.: "quantas ofertas tenho?"), use "nenhuma" e responda no resumo o que dá para fazer.
- Datas: use o calendário abaixo para converter "sexta", "sexta passada", "semana passada", "ontem", "antes de dezembro" etc. em AAAA-MM-DD. Intervalos são inclusivos. "Da sexta para trás" / "até sexta" / "sexta e antes" => ateData = a sexta mais recente que já passou ou é hoje, inclusiva. "Antes de sexta" (sem incluir) => ateData = quinta. Sem data no pedido => as duas nulas.
- campoData: "publicacao" (padrão, quando a oferta/cupom foi ao ar), "cadastro" se o pedido falar em cadastro/criação, "validade" se falar em validade/vencimento.
- status das ofertas: se o pedido não disser, para arquivar/expirar use ["publicada","enviada_whatsapp","expirada"] (não mexa em rascunhos nem agendadas, a menos que peçam). Para restaurar use ["arquivada"]. "Vencidas"/"expiradas" => ["expirada"] (o servidor também inclui as publicadas com validade vencida).
- status dos cupons: "ativo", "vencido", "arquivado". Para arquivar sem detalhe use ["ativo","vencido"]; para restaurar use ["arquivado"].
- loja e categoria: só se o pedido citar; escreva como na lista abaixo. texto: palavra-chave do título, só se o pedido citar um produto/termo.
- resumo: uma frase curta em português, falando com o dono, dizendo o que você entendeu, com as datas escritas como DD/MM (ex.: "Arquivar as ofertas publicadas até sexta, 18/12.").
- pergunta: só quando o pedido for realmente ambíguo e não der para escolher a leitura mais provável; senão null.

Lojas: ${LOJAS_AFILIADAS.join(", ")}
Categorias: ${CATEGORIAS_ADMIN.join(", ")}`;

let cliente: Anthropic | null = null;
function clienteIA() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new ErroComando("A IA ainda não está configurada neste ambiente: falta a variável ANTHROPIC_API_KEY na Vercel (marque Production e Preview e faça um novo deploy).", 503);
  }
  cliente ??= new Anthropic();
  return cliente;
}

export class ErroComando extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;

function normalizarPlano(bruto: unknown, alvoPadrao: AlvoComando): PlanoComando {
  const p = (bruto ?? {}) as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null);
  const data = (v: unknown) => (typeof v === "string" && DATA_ISO.test(v) ? v : null);
  const alvo: AlvoComando = p.alvo === "cupons" ? "cupons" : p.alvo === "ofertas" ? "ofertas" : alvoPadrao;
  const acoes = ["arquivar", "restaurar", "expirar", "nenhuma"];
  let acao = (acoes.includes(String(p.acao)) ? p.acao : "nenhuma") as PlanoComando["acao"];
  if (alvo === "cupons" && acao === "expirar") acao = "arquivar";
  const validos: readonly string[] = alvo === "cupons" ? STATUS_CUPOM : STATUS_OFERTA;
  let status = Array.isArray(p.status) ? p.status.map(String).filter((s) => validos.includes(s)) : [];
  if (acao === "restaurar") status = [alvo === "cupons" ? "arquivado" : "arquivada"];
  if (acao === "arquivar") status = status.filter((s) => s !== "arquivada" && s !== "arquivado");
  if (status.length === 0 && acao !== "nenhuma") {
    status = alvo === "cupons" ? ["ativo", "vencido"] : ["publicada", "enviada_whatsapp", "expirada"];
  }
  const casar = (v: string | null, lista: readonly string[]) =>
    v ? lista.find((x) => x.localeCompare(v, "pt-BR", { sensitivity: "base" }) === 0) ?? v : null;
  const campos = ["publicacao", "cadastro", "validade"];
  return {
    alvo,
    acao,
    campoData: (campos.includes(String(p.campoData)) ? p.campoData : "publicacao") as PlanoComando["campoData"],
    desdeData: data(p.desdeData),
    ateData: data(p.ateData),
    status,
    loja: casar(texto(p.loja), LOJAS_AFILIADAS),
    categoria: casar(texto(p.categoria), CATEGORIAS_ADMIN),
    texto: texto(p.texto),
    resumo: texto(typeof p.resumo === "string" ? p.resumo.slice(0, 300) : null) ?? "Comando entendido.",
    pergunta: texto(p.pergunta),
  };
}

/** Pede à IA para transformar o comando em um plano (filtro). */
export async function interpretarComando(comando: string, alvoPadrao: AlvoComando): Promise<PlanoComando> {
  const { hoje, calendario } = calendarioBrasilia();
  const ia = clienteIA();
  let resposta;
  try {
    resposta = await ia.beta.messages.create({
      model: MODELO_IA,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: ESQUEMA_PLANO as unknown as Record<string, unknown> } },
      system: INSTRUCOES,
      messages: [{
        role: "user",
        content: `Hoje é ${hoje} (horário de Brasília). Tela atual do painel: ${alvoPadrao}.\n\nCalendário:\n${calendario}\n\nComando: ${comando}`,
      }],
    });
  } catch (erro) {
    if (erro instanceof Anthropic.AuthenticationError) throw new ErroComando("A chave da IA (ANTHROPIC_API_KEY) foi recusada. Confira na Vercel.", 503);
    if (erro instanceof Anthropic.RateLimitError) throw new ErroComando("A IA está ocupada agora. Tente de novo em alguns segundos.", 429);
    if (erro instanceof Anthropic.APIError) throw new ErroComando(`A IA não respondeu (erro ${erro.status ?? "?"}). Tente de novo.`, 502);
    throw new ErroComando("Não consegui falar com a IA. Tente de novo.", 502);
  }
  if (resposta.stop_reason === "refusal") throw new ErroComando("A IA não aceitou esse comando. Tente escrever de outro jeito.", 422);
  const textoResposta = resposta.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
  let bruto: unknown;
  try {
    bruto = JSON.parse(textoResposta);
  } catch {
    throw new ErroComando("A IA respondeu num formato inesperado. Tente de novo.", 502);
  }
  return normalizarPlano(bruto, alvoPadrao);
}

/** Converte AAAA-MM-DD (Brasília) em instantes UTC: início do dia e início do dia seguinte. */
function inicioDoDia(iso: string) {
  return new Date(`${iso}T00:00:00${OFFSET_BRASILIA}`).toISOString();
}
function inicioDoDiaSeguinte(iso: string) {
  return new Date(new Date(`${iso}T00:00:00${OFFSET_BRASILIA}`).getTime() + 86400000).toISOString();
}

const LIMITE_PREVIA = 1000;
const sanitizarBusca = (v: string) => v.replace(/[%,()*\\]/g, " ").trim();

/** Busca o que o plano seleciona. Só leitura. */
export async function buscarPrevia(supabase: SupabaseClient, plano: PlanoComando) {
  const desde = plano.desdeData ? inicioDoDia(plano.desdeData) : null;
  const ate = plano.ateData ? inicioDoDiaSeguinte(plano.ateData) : null;
  const intervalo = (col: string) => [desde ? `${col}.gte.${desde}` : "", ate ? `${col}.lt.${ate}` : ""].filter(Boolean);

  if (plano.alvo === "ofertas") {
    let q = supabase
      .from("offers")
      .select("id, titulo, loja, categoria, status, publicado_em, criado_em, validade_promocao, imagem_principal", { count: "exact" });

    const incluiVencidas = plano.status.includes("expirada");
    const outros = plano.status.filter((s) => s !== "expirada");
    if (incluiVencidas) {
      // "Expiradas" = status expirada OU publicada com a validade já vencida.
      const { hoje } = calendarioBrasilia(); // validade_promocao é "date"
      const partes = [`status.eq.expirada`, `and(status.eq.publicada,validade_promocao.lt.${hoje})`];
      if (outros.length) partes.push(`status.in.(${outros.join(",")})`);
      q = q.or(partes.join(","));
    } else {
      q = q.in("status", plano.status.length ? plano.status : [...STATUS_OFERTA]);
    }

    if (desde || ate) {
      if (plano.campoData === "cadastro") {
        if (desde) q = q.gte("criado_em", desde);
        if (ate) q = q.lt("criado_em", ate);
      } else if (plano.campoData === "validade") {
        if (plano.desdeData) q = q.gte("validade_promocao", plano.desdeData);
        if (plano.ateData) q = q.lte("validade_promocao", plano.ateData);
      } else {
        // Data de publicação; ofertas sem publicado_em usam a data de cadastro.
        const pub = intervalo("publicado_em").join(",");
        const cad = ["publicado_em.is.null", ...intervalo("criado_em")].join(",");
        q = q.or(`and(${pub}),and(${cad})`);
      }
    }
    if (plano.loja) q = q.ilike("loja", sanitizarBusca(plano.loja));
    if (plano.categoria) q = q.ilike("categoria", sanitizarBusca(plano.categoria));
    if (plano.texto) q = q.ilike("titulo", `%${sanitizarBusca(plano.texto)}%`);

    const { data, error, count } = await q.order("publicado_em", { ascending: false, nullsFirst: false }).limit(LIMITE_PREVIA);
    if (error) throw new ErroComando("Não consegui buscar as ofertas: " + error.message, 500);
    const itens: ItemPrevia[] = (data ?? []).map((o) => ({
      id: o.id,
      titulo: o.titulo || "(sem título)",
      detalhe: [o.loja, o.categoria].filter(Boolean).join(" · "),
      data: plano.campoData === "cadastro" ? o.criado_em : plano.campoData === "validade" ? o.validade_promocao : o.publicado_em || o.criado_em,
      status: o.status,
      imagem: o.imagem_principal || null,
    }));
    return { itens, total: count ?? itens.length };
  }

  // Cupons: ativo=false é "arquivado"; vencido = ativo com validade no passado.
  let q = supabase
    .from("coupons")
    .select("id, loja, nome_cupom, valor_cupom, desconto_percentual, ativo, validade, publicado_em, criado_em", { count: "exact" });
  const agora = new Date().toISOString();
  const quer = new Set(plano.status.length ? plano.status : STATUS_CUPOM);
  const partes: string[] = [];
  if (quer.has("arquivado")) partes.push("ativo.eq.false");
  if (quer.has("ativo") && quer.has("vencido")) partes.push("ativo.eq.true");
  else if (quer.has("ativo")) partes.push(`and(ativo.eq.true,or(validade.is.null,validade.gte.${agora}))`);
  else if (quer.has("vencido")) partes.push(`and(ativo.eq.true,validade.lt.${agora})`);
  if (partes.length) q = q.or(partes.join(","));

  const col = plano.campoData === "cadastro" ? "criado_em" : plano.campoData === "validade" ? "validade" : "publicado_em";
  if (desde) q = q.gte(col, desde);
  if (ate) q = q.lt(col, ate);
  if (plano.loja) q = q.ilike("loja", sanitizarBusca(plano.loja));
  if (plano.texto) q = q.ilike("nome_cupom", `%${sanitizarBusca(plano.texto)}%`);

  const { data, error, count } = await q.order(col, { ascending: false, nullsFirst: false }).limit(LIMITE_PREVIA);
  if (error) throw new ErroComando("Não consegui buscar os cupons: " + error.message, 500);
  const itens: ItemPrevia[] = (data ?? []).map((c) => {
    const vencido = c.ativo && c.validade && c.validade < agora;
    return {
      id: c.id,
      titulo: [c.loja, c.nome_cupom].filter(Boolean).join(" · ") || "(cupom)",
      detalhe: c.valor_cupom || (c.desconto_percentual ? `${c.desconto_percentual}% OFF` : ""),
      data: (col === "criado_em" ? c.criado_em : col === "validade" ? c.validade : c.publicado_em) ?? null,
      status: !c.ativo ? "arquivado" : vencido ? "vencido" : "ativo",
      imagem: null,
    };
  });
  return { itens, total: count ?? itens.length };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Aplica a ação confirmada aos ids escolhidos na prévia. */
export async function executarAcao(supabase: SupabaseClient, alvo: AlvoComando, acao: AcaoComando, idsBrutos: unknown) {
  const ids = Array.isArray(idsBrutos) ? [...new Set(idsBrutos.map(String).filter((id) => UUID.test(id)))] : [];
  if (ids.length === 0) throw new ErroComando("Nenhum item selecionado.");
  if (ids.length > LIMITE_PREVIA) throw new ErroComando(`No máximo ${LIMITE_PREVIA} itens por vez.`);
  const agora = new Date().toISOString();
  let alterados = 0;

  for (let i = 0; i < ids.length; i += 200) {
    const lote = ids.slice(i, i + 200);
    let resultado;
    if (alvo === "ofertas") {
      if (acao === "arquivar" || acao === "expirar") {
        resultado = await supabase.from("offers")
          .update({ status: acao === "arquivar" ? "arquivada" : "expirada", agendado_para: null, destaque_imperdivel: false, destaque_ate: null, atualizado_em: agora })
          .in("id", lote).neq("status", acao === "arquivar" ? "arquivada" : "expirada").select("id");
      } else {
        resultado = await supabase.from("offers")
          .update({ status: "publicada", atualizado_em: agora })
          .in("id", lote).eq("status", "arquivada").select("id");
      }
    } else {
      if (acao === "expirar") throw new ErroComando("Cupons só podem ser arquivados ou restaurados por aqui.");
      resultado = await supabase.from("coupons")
        .update({ ativo: acao === "restaurar", atualizado_em: agora })
        .in("id", lote).eq("ativo", acao !== "restaurar").select("id");
    }
    if (resultado.error) throw new ErroComando(`Parei no item ${i + 1}: ${resultado.error.message}. ${alterados} já foram alterados.`, 500);
    alterados += resultado.data?.length ?? 0;
  }
  return { alterados };
}
