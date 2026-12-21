import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Salvamentos do painel que sobrevivem a falhas passageiras.
 *
 * Com o Agente de Ofertas aberto, o mesmo banco/login recebe muitas chamadas ao
 * mesmo tempo. Nesses momentos o Supabase às vezes responde com sessão vencida,
 * tempo esgotado ou falha de rede, e antes o painel desistia na primeira vez.
 * Aqui renovamos o login quando o erro é de sessão e tentamos de novo sozinhos.
 * Erros de regra (limite de destaques, dado inválido) não são repetidos.
 */

type ErroSupabase = { code?: string; message?: string; status?: number; details?: string; hint?: string };

const TENTATIVAS = 4;
const ESPERAS_MS = [400, 1200, 2500];

function textoDoErro(erro: unknown) {
  if (!erro) return "";
  if (typeof erro === "string") return erro;
  const e = erro as ErroSupabase;
  return [e.code, e.message, e.details, e.hint].filter(Boolean).join(" ");
}

/** Sessão vencida/rejeitada: o banco trata o pedido como visitante e a RLS barra a gravação. */
export function erroDeSessao(erro: unknown) {
  const e = (erro ?? {}) as ErroSupabase;
  const texto = textoDoErro(erro);
  return e.status === 401 || e.status === 403 ||
    ["PGRST301", "PGRST302", "PGRST303", "42501"].includes(e.code ?? "") ||
    /jwt|token|row-level security|not authenticated|sess[aã]o/i.test(texto);
}

/** Erros de regra ou de dado: repetir não adianta. */
export function erroDefinitivo(erro: unknown) {
  if (erroDeSessao(erro)) return false;
  const e = (erro ?? {}) as ErroSupabase;
  const codigo = e.code ?? "";
  return codigo === "P0001" || /^2[2-3]/.test(codigo) ||
    /limite de \d+ ofertas imperd|destaques vigentes/i.test(textoDoErro(erro));
}

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

async function renovarSessao(supabase: SupabaseClient) {
  try {
    const { error } = await supabase.auth.refreshSession();
    if (error) console.warn("Não foi possível renovar o login antes de tentar de novo.", error);
  } catch (erro) {
    console.warn("Falha ao renovar o login.", erro);
  }
}

/**
 * Executa `acao` com até 4 tentativas. `jaGravou` (opcional) é consultado antes
 * de repetir: se a tentativa anterior chegou a gravar e só a resposta se perdeu,
 * devolvemos o que já está no banco em vez de criar uma cópia.
 */
export async function salvarComTentativas<T>(
  supabase: SupabaseClient,
  acao: () => Promise<T>,
  jaGravou?: () => Promise<T | null>
): Promise<T> {
  let ultimoErro: unknown;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    try {
      if (tentativa > 1 && jaGravou) {
        const existente = await jaGravou().catch(() => null);
        if (existente) return existente;
      }
      return await acao();
    } catch (erro) {
      ultimoErro = erro;
      console.warn(`Tentativa ${tentativa} de salvar falhou:`, erro);
      if (erroDefinitivo(erro) || tentativa === TENTATIVAS) break;
      if (erroDeSessao(erro)) await renovarSessao(supabase);
      await esperar(ESPERAS_MS[tentativa - 1] ?? 2500);
    }
  }
  throw ultimoErro;
}

/** Mensagem curta para o painel, com o motivo real no fim (ajuda a diagnosticar). */
export function mensagemErroSalvar(erro: unknown, oque = "a oferta") {
  const detalhe = textoDoErro(erro) || (erro instanceof Error ? erro.message : "");
  if (erroDeSessao(erro)) {
    return `Seu login no painel expirou e não consegui renová-lo. Recarregue a página (ou entre de novo) e salve ${oque} outra vez.${detalhe ? ` Detalhe: ${detalhe}` : ""}`;
  }
  return `Não foi possível salvar ${oque} depois de 4 tentativas.${detalhe ? ` Detalhe: ${detalhe}` : " Confira sua conexão e tente de novo."}`;
}
