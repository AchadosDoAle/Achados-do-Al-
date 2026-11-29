"use client";

import { useCallback, useEffect, useState } from "react";

type ConnectionStatus = {
  connected: boolean;
  accountId: number | null;
  accountNickname: string | null;
  tokenExpiresAt: string | null;
  lastAuthenticatedAt: string | null;
  lastRefreshedAt: string | null;
  lastRefreshStatus: string | null;
  connectionStatus: string;
  lastErrorCode: string | null;
};

function formatDate(value: string | null) {
  if (!value) return "Ainda não disponível";
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export default function MercadoLivreAdminPage() {
  const [oauthMessage, setOauthMessage] = useState("");
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/oauth/mercadolivre/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível consultar o status.");
      setStatus(await response.json());
    } catch {
      setError("Não foi possível carregar os dados da integração.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const params = new URLSearchParams(window.location.search);
    const result = params.get("oauth");
    setOauthMessage(result === "success"
      ? "Conta do Mercado Livre conectada com sucesso."
      : result === "error"
        ? "Não foi possível concluir a autorização. Inicie a conexão novamente."
        : "");
    if (result) window.history.replaceState({}, "", window.location.pathname);
  }, [loadStatus]);

  async function testConnection() {
    setTesting(true);
    setTestMessage("");
    try {
      const response = await fetch("/api/oauth/mercadolivre/testar", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.erro ?? "Falha no teste.");
      setTestMessage(`Conexão confirmada para ${result.conta.nickname ?? "a conta autenticada"}.`);
      await loadStatus();
    } catch (e) {
      setTestMessage(e instanceof Error ? e.message : "Falha ao testar a conexão.");
      await loadStatus();
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7656A5]">Integrações</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#35215D]">Mercado Livre</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/60">
          Conecte a conta autorizada para que o Agente de Ofertas do Alê possa utilizar os recursos liberados pela sua aplicação no Mercado Livre.
        </p>
      </header>

      {oauthMessage && <p role="status" className="rounded-xl bg-white p-4 text-sm ring-1 ring-[#35215D]/10">{oauthMessage}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <section className="rounded-2xl border border-[#35215D]/10 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-[#35215D]">Status da conexão</h2>
            <p className="mt-1 text-sm text-ink/60">
              {loading ? "Consultando..." : status?.connected ? "A conta está conectada." : "A conta precisa ser conectada ou reconectada."}
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status?.connected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
            {loading ? "Verificando" : status?.connected ? "Conectado" : "Desconectado"}
          </span>
        </div>

        <dl className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><dt className="text-xs text-ink/50">Conta autenticada</dt><dd className="mt-1 text-sm font-semibold text-ink">{status?.accountNickname ?? (status?.accountId ? `Usuário ${status.accountId}` : "Não conectada")}</dd></div>
          <div><dt className="text-xs text-ink/50">ID da conta</dt><dd className="mt-1 text-sm font-semibold text-ink">{status?.accountId ?? "—"}</dd></div>
          <div><dt className="text-xs text-ink/50">Última autenticação</dt><dd className="mt-1 text-sm font-semibold text-ink">{formatDate(status?.lastAuthenticatedAt ?? null)}</dd></div>
          <div><dt className="text-xs text-ink/50">Validade do access token</dt><dd className="mt-1 text-sm font-semibold text-ink">{formatDate(status?.tokenExpiresAt ?? null)}</dd></div>
          <div><dt className="text-xs text-ink/50">Última renovação</dt><dd className="mt-1 text-sm font-semibold text-ink">{formatDate(status?.lastRefreshedAt ?? null)}</dd></div>
          <div><dt className="text-xs text-ink/50">Status da renovação</dt><dd className="mt-1 text-sm font-semibold text-ink">{status?.lastRefreshStatus ?? "Ainda não realizada"}</dd></div>
        </dl>

        {status?.lastErrorCode && <p className="mt-4 text-xs text-amber-800">Último código de erro: {status.lastErrorCode}</p>}

        <div className="mt-6 flex flex-wrap gap-3">
          <a href="/api/oauth/mercadolivre/iniciar" className="rounded-xl bg-[#35215D] px-5 py-3 text-sm font-bold text-white hover:bg-[#50347B]">
            {status?.connected ? "Reconectar conta" : "Conectar Mercado Livre"}
          </a>
          <button onClick={testConnection} disabled={!status?.connected || testing || loading} className="rounded-xl border border-[#35215D]/20 px-5 py-3 text-sm font-bold text-[#35215D] disabled:cursor-not-allowed disabled:opacity-50">
            {testing ? "Testando..." : "Testar conexão"}
          </button>
        </div>
        {testMessage && <p role="status" className="mt-3 text-sm text-ink/70">{testMessage}</p>}
        <p className="mt-4 text-xs text-ink/45">Tokens e segredos nunca são exibidos nesta tela.</p>
      </section>
    </div>
  );
}
