const endpointEl = document.getElementById("endpoint");
const tokenEl = document.getElementById("token");
const groupsEl = document.getElementById("groups");
const statusEl = document.getElementById("status");

function normalize(value) {
  return String(value || "").normalize("NFKC").trim().toLocaleLowerCase("pt-BR");
}

function siteOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || !["achadosdoale.com", "www.achadosdoale.com"].includes(url.hostname)) {
    throw new Error("Use somente https://achadosdoale.com ou https://www.achadosdoale.com.");
  }
  return url.origin;
}

async function activeWhatsAppTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || new URL(tab.url).origin !== "https://web.whatsapp.com") {
    throw new Error("Abra o WhatsApp Web na aba ativa.");
  }
  return tab;
}

async function load() {
  const { captureConfig } = await chrome.storage.local.get("captureConfig");
  if (!captureConfig) return;
  endpointEl.value = captureConfig.endpoint || "https://achadosdoale.com";
  groupsEl.value = Array.isArray(captureConfig.groups) ? captureConfig.groups.join("\n") : "";
  // The token is intentionally write-only in the popup.
}

async function save() {
  const endpoint = siteOrigin(endpointEl.value.trim());
  const token = tokenEl.value.trim();
  const groups = [...new Set(groupsEl.value.split(/\r?\n/).map((x) => x.trim()).filter(Boolean))];
  if (!token) throw new Error("Informe o token exclusivo de ingestão.");
  if (!groups.length) throw new Error("Informe pelo menos um grupo autorizado.");
  if (groups.some((name) => name.length > 200)) throw new Error("Cada nome de grupo deve ter até 200 caracteres.");

  const originPattern = endpoint + "/*";
  const granted = await chrome.permissions.request({ origins: [originPattern] });
  if (!granted) throw new Error("O Chrome não autorizou o acesso ao endpoint do site.");
  await chrome.storage.local.set({
    captureConfig: { endpoint, token, groups, updatedAt: new Date().toISOString() },
  });
  tokenEl.value = "";
  statusEl.textContent = "Configuração salva neste perfil do Chrome.";
}

document.getElementById("save").addEventListener("click", async () => {
  try { await save(); } catch (error) { statusEl.textContent = error.message; }
});

document.getElementById("start").addEventListener("click", async () => {
  try {
    const tab = await activeWhatsAppTab();
    const { captureConfig } = await chrome.storage.local.get("captureConfig");
    if (!captureConfig?.token || !captureConfig.groups?.length) throw new Error("Salve o endpoint, token e grupos primeiro.");
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    await chrome.tabs.sendMessage(tab.id, { type: "START_CAPTURE", groups: captureConfig.groups });
    statusEl.textContent = "Captura ativa nesta aba. Abra apenas os grupos autorizados.";
  } catch (error) { statusEl.textContent = error.message; }
});

document.getElementById("stop").addEventListener("click", async () => {
  try {
    const tab = await activeWhatsAppTab();
    await chrome.tabs.sendMessage(tab.id, { type: "STOP_CAPTURE" });
    statusEl.textContent = "Captura parada nesta aba.";
  } catch (error) { statusEl.textContent = error.message; }
});

void load().catch((error) => { statusEl.textContent = error.message; });
