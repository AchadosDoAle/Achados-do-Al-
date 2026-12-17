import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Login da Meta (Facebook Login) usado pelo app desktop "Agente de Ofertas AN"
 * para conectar o Instagram comercial do cliente.
 *
 * Fluxo:
 *   app desktop  ->  GET /instagram/conectar?porta=PORTA&app_state=NONCE
 *   site         ->  redireciona para o diálogo da Meta com um `state` assinado
 *   Meta         ->  GET /instagram/callback?code=...&state=...
 *   site         ->  troca o code por token (servidor), busca a conta do Instagram
 *                    e devolve para http://127.0.0.1:PORTA/instagram/callback
 *
 * O client_secret só existe aqui no servidor (META_APP_SECRET).
 */

const REQUEST_TIMEOUT_MS = 15_000;
const STATE_TTL_MS = 10 * 60 * 1000;
export const META_STATE_COOKIE = "meta_oauth_state";
export const META_CALLBACK_PATH = "/instagram/callback";

// Permissões do "Instagram API com Login do Facebook" para publicar no perfil comercial.
export const META_SCOPES = [
  "instagram_basic",
  "instagram_content_publish",
  "pages_show_list",
  "pages_read_engagement",
  "business_management",
];

export class MetaOAuthError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
    this.name = "MetaOAuthError";
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new MetaOAuthError(`Configuração ausente: ${name}`, "nao_configurado");
  return value;
}

export function graphVersion(): string {
  const v = process.env.META_GRAPH_VERSION?.trim() || "v23.0";
  return /^v\d+\.\d+$/.test(v) ? v : "v23.0";
}

export function getMetaAppId(): string {
  return requiredEnv("META_APP_ID");
}

function getMetaAppSecret(): string {
  return requiredEnv("META_APP_SECRET");
}

/** Precisa ser exatamente a URI cadastrada em "URIs de redirecionamento do OAuth válidos" no app Meta. */
export function getMetaRedirectUri(): string {
  const configured = process.env.META_REDIRECT_URI?.trim();
  const base = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://achadosdoale.com";
  const url = new URL(configured || META_CALLBACK_PATH, configured ? undefined : base);
  if (url.protocol !== "https:" || url.pathname !== META_CALLBACK_PATH || url.search || url.hash) {
    throw new MetaOAuthError("META_REDIRECT_URI inválida.", "redirect_uri_invalida");
  }
  return url.toString();
}

// ---------------------------------------------------------------------------
// state assinado (CSRF + leva a porta do app até o callback sem banco de dados)
// ---------------------------------------------------------------------------

export type MetaStatePayload = {
  /** porta local do app desktop (127.0.0.1:porta) */
  p: number;
  /** nonce do próprio app, devolvido intacto para ele conferir */
  a: string;
  /** nonce do navegador, também gravado em cookie httpOnly */
  n: string;
  /** expira em (ms desde epoch) */
  e: number;
};

function stateKey(): Buffer {
  // Chave própria se existir; senão deriva do app secret (nunca sai do servidor).
  const own = process.env.META_OAUTH_STATE_SECRET?.trim();
  return createHmac("sha256", own || getMetaAppSecret()).update("achados:meta-oauth-state:v1").digest();
}

function sign(data: string): string {
  return createHmac("sha256", stateKey()).update(data).digest("base64url");
}

export function parsePorta(raw: string | null): number | null {
  if (!raw || !/^\d{2,5}$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1024 && n <= 65535 ? n : null;
}

export function parseAppState(raw: string | null): string | null {
  if (!raw) return null;
  return /^[A-Za-z0-9_-]{8,128}$/.test(raw) ? raw : null;
}

export function createSignedState(porta: number, appState: string): { state: string; browserNonce: string } {
  const browserNonce = randomBytes(24).toString("base64url");
  const payload: MetaStatePayload = { p: porta, a: appState, n: browserNonce, e: Date.now() + STATE_TTL_MS };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { state: `${body}.${sign(body)}`, browserNonce };
}

/** Confere assinatura, validade e o cookie do navegador. Devolve null se algo não bater. */
export function verifySignedState(state: string | null, cookieNonce: string | undefined): MetaStatePayload | null {
  if (!state || state.length > 1024) return null;
  const [body, sig] = state.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let payload: MetaStatePayload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof payload?.e !== "number" || payload.e < Date.now()) return null;
  if (parsePorta(String(payload.p)) === null || parseAppState(payload.a) === null) return null;
  if (!cookieNonce || typeof payload.n !== "string") return null;
  const a = Buffer.from(payload.n);
  const b = Buffer.from(cookieNonce);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return payload;
}

/** Só devolve para o próprio computador do cliente, nunca para outro host. */
export function appCallbackUrl(porta: number): URL {
  return new URL(`http://127.0.0.1:${porta}/instagram/callback`);
}

export function buildMetaDialogUrl(state: string): URL {
  const url = new URL(`https://www.facebook.com/${graphVersion()}/dialog/oauth`);
  url.searchParams.set("client_id", getMetaAppId());
  url.searchParams.set("redirect_uri", getMetaRedirectUri());
  url.searchParams.set("state", state);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", META_SCOPES.join(","));
  return url;
}

// ---------------------------------------------------------------------------
// Graph API
// ---------------------------------------------------------------------------

async function graphGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`https://graph.facebook.com/${graphVersion()}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number; type?: string } } & T;
  if (!res.ok || json.error) {
    const msg = json.error?.message || `HTTP ${res.status}`;
    // código 100 + "verification code" = code expirado/reutilizado
    const code = /verification code|authorization code/i.test(msg) ? "codigo_expirado" : "falha_graph";
    throw new MetaOAuthError(msg, code);
  }
  return json;
}

type TokenResponse = { access_token: string; token_type?: string; expires_in?: number };

export async function exchangeCodeForToken(code: string): Promise<TokenResponse> {
  const short = await graphGet<TokenResponse>("oauth/access_token", {
    client_id: getMetaAppId(),
    client_secret: getMetaAppSecret(),
    redirect_uri: getMetaRedirectUri(),
    code,
  });
  if (!short.access_token) throw new MetaOAuthError("Resposta sem access_token.", "falha_graph");
  // Troca pelo token de longa duração (~60 dias); se falhar, segue com o curto.
  try {
    const long = await graphGet<TokenResponse>("oauth/access_token", {
      grant_type: "fb_exchange_token",
      client_id: getMetaAppId(),
      client_secret: getMetaAppSecret(),
      fb_exchange_token: short.access_token,
    });
    if (long.access_token) return long;
  } catch {
    /* mantém o token curto */
  }
  return short;
}

export type InstagramConta = {
  ig_user_id: string;
  ig_username: string;
  page_id: string;
  page_name: string;
};

type AccountsResponse = {
  data?: Array<{
    id: string;
    name?: string;
    instagram_business_account?: { id: string; username?: string };
  }>;
  paging?: { next?: string };
};

/** Páginas do Facebook do usuário que têm Instagram comercial/criador vinculado. */
export async function findInstagramAccounts(userToken: string): Promise<{ contas: InstagramConta[]; totalPaginas: number }> {
  const res = await graphGet<AccountsResponse>("me/accounts", {
    fields: "id,name,instagram_business_account{id,username}",
    limit: "100",
    access_token: userToken,
  });
  const pages = res.data ?? [];
  const contas = pages
    .filter((p) => p.instagram_business_account?.id)
    .map((p) => ({
      ig_user_id: p.instagram_business_account!.id,
      ig_username: p.instagram_business_account!.username ?? "",
      page_id: p.id,
      page_name: p.name ?? "",
    }));
  return { contas, totalPaginas: pages.length };
}
