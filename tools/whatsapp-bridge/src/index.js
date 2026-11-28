import "dotenv/config";
import qrcode from "qrcode-terminal";
import { Client, LocalAuth } from "whatsapp-web.js";

const baseUrl = process.env.AGENT_INGEST_URL?.replace(/\/$/, "");
const token = process.env.AGENT_INGEST_TOKEN;
const allowlist = new Set(
  (process.env.WHATSAPP_GROUPS ?? "").split(",").map((value) => value.trim()).filter(Boolean)
);

if (!baseUrl || !token) {
  console.error("Configure AGENT_INGEST_URL and AGENT_INGEST_TOKEN in .env.");
  process.exit(1);
}

const client = new Client({
  authStrategy: new LocalAuth({ clientId: "achados-do-ale" }),
  puppeteer: { headless: true, args: ["--no-sandbox", "--disable-setuid-sandbox"] },
});

client.on("qr", (qr) => {
  console.log("Leia este QR no WhatsApp > Aparelhos conectados:");
  qrcode.generate(qr, { small: true });
});
client.on("authenticated", () => console.log("Sessão autenticada."));
client.on("auth_failure", () => console.error("Falha de autenticação. Remova a sessão local somente se quiser refazer o vínculo."));
client.on("disconnected", (reason) => console.error("WhatsApp desconectado:", reason));

client.on("message", async (message) => {
  try {
    const chat = await message.getChat();
    if (!chat.isGroup) return;
    const groupId = chat.id?._serialized ?? "";
    const groupName = chat.name ?? "";
    if (allowlist.size && !allowlist.has(groupId) && !allowlist.has(groupName)) return;

    const media = [];
    if (message.hasMedia) {
      const item = await message.downloadMedia();
      if (item) {
        media.push({
          mimetype: item.mimetype,
          filename: item.filename ?? null,
          data: item.data,
        });
      }
    }

    const response = await fetch(`${baseUrl}/api/agente/receber`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sourceMessageId: message.id?._serialized,
        sourceGroupId: groupId,
        sourceGroupName: groupName,
        senderName: message._data?.notifyName ?? null,
        messageText: message.body ?? "",
        messageTimestamp: message.timestamp ? new Date(message.timestamp * 1000).toISOString() : null,
        media,
        metadata: { source: "whatsapp-web", type: message.type },
      }),
    });
    if (!response.ok) console.error("Falha ao encaminhar mensagem:", response.status);
  } catch (error) {
    console.error("Falha ao processar mensagem recebida:", error instanceof Error ? error.message : "erro desconhecido");
  }
});

await client.initialize();
