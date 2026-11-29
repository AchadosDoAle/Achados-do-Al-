"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");

const MAX_MEDIA_BYTES = 60 * 1024;
const MAX_TEXT_LENGTH = 20_000;
const MAX_DELIVERED_IDS = 20_000;

function normalizar(value) {
  return String(value ?? "").normalize("NFKC").trim().toLocaleLowerCase("pt-BR");
}

function criarFiltroDeGrupos(groupAllowlist) {
  const values = Array.isArray(groupAllowlist)
    ? groupAllowlist
    : typeof groupAllowlist === "string"
      ? groupAllowlist.split(",")
      : [];
  const permitidos = new Set(values.map(normalizar).filter(Boolean));
  if (!permitidos.size) {
    throw new Error("Configure explicitamente os grupos de compras autorizados.");
  }

  return (chat) => {
    if (!chat?.isGroup) return false;
    const id = chat.id?._serialized ?? "";
    const nome = chat.name ?? "";
    return permitidos.has(normalizar(id)) || permitidos.has(normalizar(nome));
  };
}

function grupoAutorizado(chat, groupAllowlist) {
  return criarFiltroDeGrupos(groupAllowlist)(chat);
}

async function attachWhatsAppBridge(options) {
  const {
    client,
    stateDirectory,
    safeStorage,
    endpoint,
    token,
    groupAllowlist,
    backfillLimit = 500,
    flushIntervalMs = 5_000,
    log = () => {},
  } = options ?? {};

  if (!client || typeof client.on !== "function" || typeof client.getChats !== "function") {
    throw new TypeError("Passe o cliente WhatsApp já autenticado pelo desktop.");
  }
  if (!stateDirectory || !safeStorage?.isEncryptionAvailable?.()) {
    throw new Error("A fila local exige o armazenamento criptografado do Electron.");
  }
  const url = new URL(endpoint ?? "");
  if (url.protocol !== "https:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") {
    throw new Error("O endpoint precisa usar HTTPS.");
  }
  if (!token || typeof token !== "string") {
    throw new Error("Configure o token do endpoint no armazenamento criptografado do desktop.");
  }

  const aceitaGrupo = criarFiltroDeGrupos(groupAllowlist);
  const limit = Math.max(1, Math.min(2_000, Math.floor(backfillLimit)));
  const directory = path.join(stateDirectory, "agent-bridge");
  const queuePath = path.join(directory, "outbox.enc");
  await fs.mkdir(directory, { recursive: true });

  const encode = (value) => safeStorage.encryptString(JSON.stringify(value)).toString("base64");
  const decode = (value) => JSON.parse(safeStorage.decryptString(Buffer.from(value, "base64")));
  let state = { pending: [], delivered: [] };

  try {
    state = decode(await fs.readFile(queuePath, "utf8"));
    if (!Array.isArray(state.pending) || !Array.isArray(state.delivered)) {
      throw new Error("Formato da fila local inválido.");
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const delivered = new Set(state.delivered.slice(-MAX_DELIVERED_IDS));
  const pending = new Map(state.pending.map((entry) => [entry.sourceMessageId, entry]));
  let persistChain = Promise.resolve();
  let flushing = false;
  let backfillRunning = false;
  let closed = false;

  const persist = () => {
    persistChain = persistChain.then(async () => {
      const next = {
        pending: [...pending.values()],
        delivered: [...delivered].slice(-MAX_DELIVERED_IDS),
      };
      const tempPath = queuePath + ".tmp";
      await fs.writeFile(tempPath, encode(next), { encoding: "utf8", mode: 0o600 });
      await fs.rename(tempPath, queuePath);
    });
    return persistChain;
  };

  const enqueue = async (message, chat, historyBackfill) => {
    const sourceMessageId = message?.id?._serialized;
    const sourceGroupId = chat?.id?._serialized ?? "";
    if (!sourceMessageId || delivered.has(sourceMessageId) || pending.has(sourceMessageId)) return;
    if (!sourceGroupId.endsWith("@g.us") || !aceitaGrupo(chat) || message.fromMe) return;

    const media = [];
    if (message.hasMedia) {
      try {
        const item = await message.downloadMedia();
        if (item?.data) {
          const bytes = Buffer.from(item.data, "base64");
          media.push(bytes.length <= MAX_MEDIA_BYTES
            ? { mimetype: item.mimetype, filename: item.filename ?? null, data: item.data }
            : { mimetype: item.mimetype, filename: item.filename ?? null, omitted: true });
        }
      } catch {
        media.push({ mimetype: "application/octet-stream", filename: null, omitted: true });
      }
    }

    pending.set(sourceMessageId, {
      sourceMessageId,
      sourceGroupId,
      sourceGroupName: String(chat.name ?? "").slice(0, 200),
      messageText: String(message.body ?? "").slice(0, MAX_TEXT_LENGTH),
      messageTimestamp: message.timestamp
        ? new Date(message.timestamp * 1000).toISOString()
        : null,
      media,
      metadata: {
        source: "whatsapp-web",
        type: String(message.type ?? "unknown").slice(0, 80),
        historyBackfill,
      },
    });
    await persist();
  };

  const flush = async () => {
    if (closed || flushing) return;
    flushing = true;
    try {
      for (const [id, payload] of pending) {
        let response;
        try {
          response = await fetch(new URL("/api/agente/receber", url), {
            method: "POST",
            headers: {
              authorization: "Bearer " + token,
              "content-type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(15_000),
          });
        } catch (error) {
          log("Fila do agente aguardando conexão: " + (error?.message ?? "erro de rede"));
          break;
        }
        if (!response.ok) {
          log("Fila do agente aguardando resposta do servidor: HTTP " + response.status);
          break;
        }
        pending.delete(id);
        delivered.add(id);
        await persist();
      }
    } finally {
      flushing = false;
    }
  };

  const safeFlush = () => {
    void flush().catch((error) => {
      log("Não foi possível atualizar a fila local: " + (error?.message ?? "erro"));
    });
  };

  const onMessage = async (message) => {
    try {
      const chat = await message.getChat();
      await enqueue(message, chat, false);
      safeFlush();
    } catch (error) {
      log("Não foi possível guardar uma mensagem do WhatsApp: " + (error?.message ?? "erro"));
    }
  };

  const backfill = async () => {
    try {
      const chats = await client.getChats();
      for (const chat of chats) {
        if (!aceitaGrupo(chat)) continue;
        const messages = await chat.fetchMessages({ limit });
        for (const message of messages) {
          await enqueue(message, chat, true);
        }
      }
      await flush();
      log("Importação inicial concluída para os grupos autorizados.");
    } catch (error) {
      log("A importação inicial será repetida na próxima reconexão: " + (error?.message ?? "erro"));
    }
  };

  const onReady = async () => {
    if (backfillRunning || closed) return;
    backfillRunning = true;
    try {
      await backfill();
    } finally {
      backfillRunning = false;
    }
  };

  client.on("message", onMessage);
  client.on("ready", onReady);
  if (client.info) void onReady();

  const timer = setInterval(safeFlush, Math.max(1_000, flushIntervalMs));
  timer.unref?.();

  return {
    async close() {
      closed = true;
      clearInterval(timer);
      client.removeListener?.("message", onMessage);
      client.removeListener?.("ready", onReady);
      await persistChain;
    },
    flush,
  };
}

module.exports = {
  attachWhatsAppBridge,
  criarFiltroDeGrupos,
  grupoAutorizado,
};
