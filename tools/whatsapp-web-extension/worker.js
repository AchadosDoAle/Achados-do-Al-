const QUEUE_KEY = "agentOutbox";
const DELIVERED_KEY = "agentDelivered";
const MAX_QUEUE = 1000;
const MAX_DELIVERED = 5000;
let flushing = false;

function normalize(value) {
  return String(value || "").normalize("NFKC").trim().toLocaleLowerCase("pt-BR");
}

async function enqueue(payload) {
  const { captureConfig, [QUEUE_KEY]: current = [], [DELIVERED_KEY]: delivered = [] } =
    await chrome.storage.local.get(["captureConfig", QUEUE_KEY, DELIVERED_KEY]);
  if (!captureConfig?.token || !captureConfig.groups?.some((name) => normalize(name) === normalize(payload.sourceGroupName))) {
    throw new Error("Grupo não autorizado pela configuração local.");
  }
  if (!payload.sourceMessageId || payload.sourceMessageId.length > 300 || payload.messageText.length > 20000) {
    throw new Error("Mensagem fora dos limites permitidos.");
  }
  if (delivered.includes(payload.sourceMessageId) || current.some((item) => item.sourceMessageId === payload.sourceMessageId)) {
    return { duplicate: true };
  }
  if (current.length >= MAX_QUEUE) throw new Error("Fila local cheia; conecte o site antes de continuar.");
  const next = [...current, payload];
  await chrome.storage.local.set({ [QUEUE_KEY]: next });
  void flush();
  return { queued: true };
}

async function flush() {
  if (flushing) return;
  flushing = true;
  try {
    while (true) {
      const data = await chrome.storage.local.get(["captureConfig", QUEUE_KEY, DELIVERED_KEY]);
      const config = data.captureConfig;
      const queue = data[QUEUE_KEY] || [];
      const delivered = data[DELIVERED_KEY] || [];
      if (!config?.token || !queue.length) return;
      const endpoint = new URL("/api/agente/receber", config.endpoint).toString();
      let response;
      try {
        response = await fetch(endpoint, {
          method: "POST",
          headers: { authorization: "Bearer " + config.token, "content-type": "application/json" },
          body: JSON.stringify(queue[0]),
        });
      } catch {
        return;
      }
      if (!response.ok) return;
      await chrome.storage.local.set({
        [QUEUE_KEY]: queue.slice(1),
        [DELIVERED_KEY]: [...delivered, queue[0].sourceMessageId].slice(-MAX_DELIVERED),
      });
    }
  } finally {
    flushing = false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CAPTURE_MESSAGE") return false;
  if (!sender.url || new URL(sender.url).origin !== "https://web.whatsapp.com") {
    sendResponse({ ok: false, error: "Origem não permitida." });
    return false;
  }
  void enqueue(message.payload).then(
    (result) => sendResponse({ ok: true, ...result }),
    (error) => sendResponse({ ok: false, error: error.message })
  );
  return true;
});

chrome.alarms.create("agent-outbox-retry", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "agent-outbox-retry") void flush();
});
