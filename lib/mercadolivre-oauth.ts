import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { criarClienteAdmin } from "@/lib/supabase/admin";

const TOKEN_URL = "https://api.mercadolibre.com/oauth/token";
const USER_URL = "https://api.mercadolibre.com/users/me";
const CLOCK_SKEW_MS = 90_000;
const REQUEST_TIMEOUT_MS = 15_000;

type TokenResponse = {
  access_token?: unknown;
  refresh_token?: unknown;
  token_type?: unknown;
  expires_in?: unknown;
  user_id?: unknown;
  scope?: unknown;
};

type CredentialRow = {
  access_token_encrypted: string;
  refresh_token_encrypted: string;
  token_expires_at: string;
  connection_status: string;
};

export class MercadoLivreOAuthError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status = 400
  ) {
    super(message);
    this.name = "MercadoLivreOAuthError";
  }
}

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new MercadoLivreOAuthError(`Configuração ausente: ${name}`, "not_configured", 503);
  return value;
}

export function getMercadoLivreRedirectUri(): string {
  const configured = requiredEnv("MERCADOLIVRE_REDIRECT_URI");
  const url = new URL(configured);
  if (url.protocol !== "https:" || url.hostname !== "achadosdoale.com" ||
      url.pathname !== "/api/oauth/mercadolivre/callback" || url.search || url.hash) {
    throw new MercadoLivreOAuthError("MERCADOLIVRE_REDIRECT_URI inválida.", "invalid_redirect_uri", 500);
  }
  return url.toString();
}

function encryptionKey(): Buffer {
  const raw = requiredEnv("MERCADOLIVRE_TOKEN_ENCRYPTION_KEY");
  if (!/^[a-f0-9]{64}$/i.test(raw)) {
    throw new MercadoLivreOAuthError(
      "MERCADOLIVRE_TOKEN_ENCRYPTION_KEY precisa conter 64 caracteres hexadecimais.",
      "invalid_encryption_key",
      500
    );
  }
  return Buffer.from(raw, "hex");
}

export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

export function decryptSecret(value: string): string {
  const [ivPart, tagPart, encryptedPart] = value.split(".");
  if (!ivPart || !tagPart || !encryptedPart) {
    throw new MercadoLivreOAuthError("Credencial armazenada em formato inválido.", "invalid_ciphertext", 500);
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedPart, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new MercadoLivreOAuthError(
      "Não foi possível descriptografar as credenciais. Confira a chave de criptografia.",
      "decryption_failed",
      500
    );
  }
}

export function hashOAuthValue(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function createPkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

function validateTokenResponse(payload: TokenResponse) {
  const accessToken = typeof payload.access_token === "string" ? payload.access_token : "";
  const refreshToken = typeof payload.refresh_token === "string" ? payload.refresh_token : "";
  const tokenType = typeof payload.token_type === "string" ? payload.token_type : "";
  const expiresIn = Number(payload.expires_in);
  const userId = Number(payload.user_id);

  if (!accessToken || !refreshToken || tokenType.toLowerCase() !== "bearer" ||
      !Number.isFinite(expiresIn) || expiresIn <= 0 ||
      !Number.isSafeInteger(userId) || userId <= 0) {
    throw new MercadoLivreOAuthError(
      "O Mercado Livre retornou uma resposta de token incompleta ou inválida.",
      "invalid_token_response",
      502
    );
  }

  const scope = typeof payload.scope === "string" ? payload.scope : "";
  const grantedScopes = new Set(scope.split(/\\s+/).filter(Boolean));
  if (!grantedScopes.has("offline_access") || !grantedScopes.has("read")) {
    throw new MercadoLivreOAuthError(
      "A aplicação precisa conceder os escopos read e offline_access no Mercado Livre.",
      "required_scope_missing",
      403
    );
  }

  return {
    accessToken,
    refreshToken,
    tokenType: "Bearer",
    expiresIn,
    userId,
    scope,
  };
}

async function tokenRequest(params: URLSearchParams) {
  let response: Response;
  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: params,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new MercadoLivreOAuthError(
      "Falha de comunicação com o Mercado Livre.",
      "mercadolivre_unreachable",
      502
    );
  }

  let payload: TokenResponse & { error?: string; message?: string };
  try {
    payload = await response.json();
  } catch {
    throw new MercadoLivreOAuthError("Resposta inválida do Mercado Livre.", "invalid_provider_response", 502);
  }

  if (!response.ok) {
    const providerCode = typeof payload.error === "string" ? payload.error : "provider_error";
    throw new MercadoLivreOAuthError(
      providerCode === "invalid_grant"
        ? "A autorização expirou, foi revogada ou o código/token já foi utilizado. Reconecte a conta."
        : "O Mercado Livre recusou a solicitação de autenticação.",
      providerCode,
      response.status >= 500 ? 502 : 400
    );
  }

  return validateTokenResponse(payload);
}

export async function exchangeAuthorizationCode(code: string, verifier: string) {
  const params = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: requiredEnv("MERCADOLIVRE_CLIENT_ID"),
    client_secret: requiredEnv("MERCADOLIVRE_CLIENT_SECRET"),
    code,
    redirect_uri: getMercadoLivreRedirectUri(),
    code_verifier: verifier,
  });
  return tokenRequest(params);
}

export async function saveMercadoLivreTokens(token: ReturnType<typeof validateTokenResponse>) {
  const supabase = criarClienteAdmin();
  const { data: profile } = await fetchMercadoLivreProfile(token.accessToken).catch(() => ({ data: null }));
  const { error } = await supabase.from("mercadolivre_credentials").upsert({
    id: 1,
    account_user_id: token.userId,
    account_nickname: profile?.nickname ?? null,
    access_token_encrypted: encryptSecret(token.accessToken),
    refresh_token_encrypted: encryptSecret(token.refreshToken),
    token_expires_at: new Date(Date.now() + token.expiresIn * 1000).toISOString(),
    token_type: token.tokenType,
    scope: token.scope,
    connection_status: "connected",
    last_authenticated_at: new Date().toISOString(),
    last_refreshed_at: null,
    last_refresh_status: "not_needed",
    last_error_code: null,
    refresh_lock_until: null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "id" });

  if (error) throw new MercadoLivreOAuthError("Não foi possível armazenar as credenciais no Supabase.", "credential_storage_failed", 500);
}

async function fetchMercadoLivreProfile(accessToken: string) {
  const response = await fetch(USER_URL, {
    headers: { Authorization: `Bearer ${accessToken}`, accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error("profile_lookup_failed");
  const data = await response.json() as { id?: number; nickname?: string; username?: string };
  return { data: { id: data.id, nickname: data.nickname ?? data.username ?? null } };
}

async function readCredentialRow(): Promise<CredentialRow | null> {
  const supabase = criarClienteAdmin();
  const { data, error } = await supabase
    .from("mercadolivre_credentials")
    .select("access_token_encrypted,refresh_token_encrypted,token_expires_at,connection_status")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new MercadoLivreOAuthError("Não foi possível consultar o status da conexão.", "database_read_failed", 500);
  return data as CredentialRow | null;
}

async function refreshAccessToken(row: CredentialRow): Promise<string> {
  const supabase = criarClienteAdmin();
  const now = new Date();
  const lockUntil = new Date(now.getTime() + 30_000).toISOString();

  const { data: lock, error: lockError } = await supabase
    .from("mercadolivre_credentials")
    .update({ refresh_lock_until: lockUntil, updated_at: now.toISOString() })
    .eq("id", 1)
    .or(`refresh_lock_until.is.null,refresh_lock_until.lt.${now.toISOString()}`)
    .select("refresh_token_encrypted")
    .maybeSingle();

  if (lockError) throw new MercadoLivreOAuthError("Não foi possível reservar a renovação do token.", "refresh_lock_failed", 503);

  if (!lock) {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const latest = await readCredentialRow();
      if (latest && new Date(latest.token_expires_at).getTime() > Date.now() + CLOCK_SKEW_MS) {
        return decryptSecret(latest.access_token_encrypted);
      }
    }
    throw new MercadoLivreOAuthError("A renovação já está em andamento. Tente novamente em instantes.", "refresh_in_progress", 409);
  }

  try {
    const refreshToken = decryptSecret(lock.refresh_token_encrypted);
    const params = new URLSearchParams({
      grant_type: "refresh_token",
      client_id: requiredEnv("MERCADOLIVRE_CLIENT_ID"),
      client_secret: requiredEnv("MERCADOLIVRE_CLIENT_SECRET"),
      refresh_token: refreshToken,
    });
    const token = await tokenRequest(params);
    const { error } = await supabase.from("mercadolivre_credentials").update({
      account_user_id: token.userId,
      access_token_encrypted: encryptSecret(token.accessToken),
      refresh_token_encrypted: encryptSecret(token.refreshToken),
      token_expires_at: new Date(Date.now() + token.expiresIn * 1000).toISOString(),
      token_type: token.tokenType,
      scope: token.scope,
      connection_status: "connected",
      last_refreshed_at: new Date().toISOString(),
      last_refresh_status: "success",
      last_error_code: null,
      refresh_lock_until: null,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    if (error) {
      throw new MercadoLivreOAuthError(
        "O Mercado Livre renovou o token, mas o Supabase não confirmou o armazenamento. Reconecte a conta antes de novas chamadas.",
        "refresh_storage_failed",
        500
      );
    }
    return token.accessToken;
  } catch (error) {
    const oauthError = error instanceof MercadoLivreOAuthError
      ? error
      : new MercadoLivreOAuthError("Falha inesperada ao renovar a conexão.", "refresh_failed", 502);
    const revoked = oauthError.code === "invalid_grant" || oauthError.code === "refresh_storage_failed";
    await supabase.from("mercadolivre_credentials").update({
      connection_status: revoked ? "reconnect_required" : "error",
      last_refresh_status: revoked ? "reconnect_required" : "error",
      last_error_code: oauthError.code,
      refresh_lock_until: null,
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    throw oauthError;
  }
}

export async function getMercadoLivreAccessToken(): Promise<string> {
  const row = await readCredentialRow();
  if (!row || row.connection_status !== "connected") {
    throw new MercadoLivreOAuthError("A conta do Mercado Livre não está conectada. Faça a autenticação novamente.", "not_connected", 409);
  }
  if (new Date(row.token_expires_at).getTime() > Date.now() + CLOCK_SKEW_MS) {
    return decryptSecret(row.access_token_encrypted);
  }
  return refreshAccessToken(row);
}

export async function testMercadoLivreConnection() {
  const accessToken = await getMercadoLivreAccessToken();
  let response: Response;
  try {
    response = await fetch(USER_URL, {
      headers: { Authorization: `Bearer ${accessToken}`, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new MercadoLivreOAuthError("Não foi possível consultar a conta no Mercado Livre.", "profile_unreachable", 502);
  }

  if (response.status === 401 || response.status === 403) {
    const supabase = criarClienteAdmin();
    await supabase.from("mercadolivre_credentials").update({
      connection_status: "reconnect_required",
      last_error_code: "access_denied",
      updated_at: new Date().toISOString(),
    }).eq("id", 1);
    throw new MercadoLivreOAuthError("O Mercado Livre recusou o acesso. Reconecte a conta.", "access_denied", 401);
  }
  if (!response.ok) throw new MercadoLivreOAuthError("Falha ao testar a conexão com o Mercado Livre.", "profile_request_failed", 502);
  const profile = await response.json() as { id?: number; nickname?: string; username?: string };
  return { accountId: profile.id ?? null, nickname: profile.nickname ?? profile.username ?? null };
}

export async function getMercadoLivreConnectionStatus() {
  const supabase = criarClienteAdmin();
  const { data, error } = await supabase
    .from("mercadolivre_credentials")
    .select("account_user_id,account_nickname,token_expires_at,last_authenticated_at,last_refreshed_at,last_refresh_status,connection_status,last_error_code")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new MercadoLivreOAuthError("Não foi possível consultar o status da conexão.", "database_read_failed", 500);
  if (!data) {
    return {
      connected: false,
      accountId: null,
      accountNickname: null,
      tokenExpiresAt: null,
      lastAuthenticatedAt: null,
      lastRefreshedAt: null,
      lastRefreshStatus: null,
      connectionStatus: "not_connected",
      lastErrorCode: null,
    };
  }
  const tokenValid = data.connection_status === "connected" &&
    new Date(data.token_expires_at).getTime() > Date.now();
  return {
    connected: data.connection_status === "connected",
    accountId: data.account_user_id,
    accountNickname: data.account_nickname,
    tokenExpiresAt: data.token_expires_at,
    lastAuthenticatedAt: data.last_authenticated_at,
    lastRefreshedAt: data.last_refreshed_at,
    lastRefreshStatus: data.last_refresh_status,
    connectionStatus: tokenValid ? "connected" : data.connection_status,
    lastErrorCode: data.last_error_code,
  };
}
