(() => {
  if (globalThis.__achadosAgentCaptureInstalled) return;
  globalThis.__achadosAgentCaptureInstalled = true;

  const normalize = (value) => String(value || "").normalize("NFKC").trim().toLocaleLowerCase("pt-BR");
  let allowed = new Set();
  let observer = null;
  let timer = null;
  const sent = new Set();

  function getMain() {
    return document.querySelector("#main") || document.querySelector('[role="main"]');
  }

  function activeGroup() {
    const main = getMain();
    const header = main?.querySelector("header");
    if (!header) return null;
    const title = header.querySelector('[data-testid="conversation-info-header-chat-title"]') ||
      header.querySelector("span[title]");
    const name = (title?.getAttribute("title") || title?.textContent || "").trim();
    const groupControl = [...header.querySelectorAll("[aria-label],[title]")].some((node) =>
      /dados do grupo|group info|group details/i.test(
        (node.getAttribute("aria-label") || "") + " " + (node.getAttribute("title") || "")
      )
    );
    if (!name || !groupControl || !allowed.has(normalize(name))) return null;
    return name;
  }

  async function stableGroupId(name) {
    const bytes = new TextEncoder().encode(normalize(name));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return "wa-" + hex.slice(0, 48) + "@g.us";
  }

  async function scan(historyBackfill) {
    const main = getMain();
    const groupName = activeGroup();
    if (!main || !groupName) return;
    const groupId = await stableGroupId(groupName);
    const nodes = [...main.querySelectorAll('[data-testid="msg-container"][data-id], .message-in[data-id]')];
    for (const node of nodes) {
      if (!node.classList.contains("message-in") && !node.closest(".message-in")) continue;
      if (node.classList.contains("message-out") || node.closest(".message-out")) continue;
      const rawId = node.getAttribute("data-id");
      const text = (node.querySelector(".selectable-text")?.innerText || "").trim().slice(0, 20000);
      if (!rawId || !text) continue;
      const sourceMessageId = groupId + ":" + rawId.slice(0, 220);
      if (sent.has(sourceMessageId)) continue;
      sent.add(sourceMessageId);
      const time = node.querySelector("time[datetime]")?.getAttribute("datetime") || null;
      chrome.runtime.sendMessage({
        type: "CAPTURE_MESSAGE",
        payload: {
          sourceMessageId,
          sourceGroupId: groupId,
          sourceGroupName: groupName.slice(0, 200),
          messageText: text,
          messageTimestamp: time,
          media: [],
          metadata: { source: "whatsapp-web-extension", type: "text", historyBackfill },
        },
      }).catch(() => sent.delete(sourceMessageId));
    }
  }

  function start(groups) {
    allowed = new Set(groups.map(normalize).filter(Boolean));
    if (observer) observer.disconnect();
    if (timer) clearInterval(timer);
    const main = getMain();
    if (!main) return;
    void scan(true);
    observer = new MutationObserver(() => void scan(false));
    observer.observe(main, { subtree: true, childList: true, characterData: true });
    timer = setInterval(() => void scan(false), 5000);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "START_CAPTURE" && Array.isArray(message.groups)) {
      start(message.groups.filter((name) => typeof name === "string"));
      sendResponse({ ok: true });
    }
    if (message?.type === "STOP_CAPTURE") {
      observer?.disconnect();
      if (timer) clearInterval(timer);
      observer = null;
      timer = null;
      sendResponse({ ok: true });
    }
  });
})();
