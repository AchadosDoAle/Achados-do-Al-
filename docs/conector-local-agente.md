# Conector local do agente de promoções

## Arquitetura

O aplicativo Achados do Alê Desktop já mantém o cliente `whatsapp-web.js`, a sessão persistente identificada como `achadosdoale` e o histórico no diretório privado do Electron. O conector deste repositório é um módulo para anexar a esse cliente existente. Ele não cria outro navegador, não abre outro QR e não lê conversas individuais.

A captura ocorre somente em grupos cujo nome ou ID conste na lista explícita de grupos de compras. A lista inicial inclui os grupos legíveis nas imagens fornecidas, incluindo `🏁 @promedehomem 2 - Promoções e Cupons`. Complete a lista com os demais grupos da lista “Compras” no WhatsApp.

## Integração necessária no aplicativo desktop

O código-fonte do desktop não está neste repositório; o aplicativo instalado está empacotado. Para ativar a captura, o código-fonte do desktop precisa importar `tools/whatsapp-bridge/adapter.cjs` e anexá-lo ao objeto `client` existente, depois de inicializar o cliente:

```js
const { attachWhatsAppBridge } = require("./tools/whatsapp-bridge/adapter.cjs");

await attachWhatsAppBridge({
  client,
  stateDirectory: require("electron").app.getPath("userData"),
  safeStorage: require("electron").safeStorage,
  endpoint: config.agentIngestUrl,
  token: config.agentIngestToken,
  groupAllowlist: config.whatsappGroups,
  backfillLimit: 500,
  log: (message) => this.log(message),
});
```

A configuração deve ser guardada com o mecanismo criptografado `safeStorage` do aplicativo, nunca em código, Git ou logs. Não execute o adaptador como um segundo processo enquanto o aplicativo desktop estiver conectado. O módulo persiste sua fila criptografada em `userData/agent-bridge/`; ele não apaga nem altera `wwebjs_auth`, o perfil `achadosdoale` ou os arquivos de histórico existentes.

A importação inicial consulta até 500 mensagens recentes de cada grupo autorizado. O evento ao vivo captura mensagens novas. A chave original do WhatsApp torna os reenvios idempotentes.

## Caminho da mensagem

1. O adaptador guarda a mensagem numa fila local cifrada e a envia a `POST /api/agente/receber`.
2. O servidor valida token, tamanho, ID de grupo e conteúdo antes de gravar em `public.agent_inbox`.
3. Um worker autorizado reserva uma mensagem em `POST /api/agente/proxima`. A reserva dura três minutos; mensagens travadas podem ser retomadas.
4. O worker envia o resultado a `POST /api/agente/concluir` com estado `review`, `rejected` ou `error`.

As propostas de oferta e cupom ficam em `agent_result` para revisão. Os objetos devem refletir os schemas existentes: `offers` usa campos como `titulo`, `loja`, `preco_atual`, `link_produto` e `texto_publicacao`; `coupons` usa `codigo`, `loja`, `desconto`, `link` e `validade`. Este fluxo não cria nem publica registros em `offers` ou `coupons`.

## Configuração e segredos

- Configure `AGENT_INGEST_TOKEN` na hospedagem e no armazenamento criptografado do desktop. Gere um segredo longo e exclusivo.
- Configure o endpoint do site no armazenamento criptografado do desktop.
- Mantenha a lista de grupos de compras autorizados explícita. Conversas pessoais e grupos não listados são ignorados.
- A service role do Supabase permanece exclusivamente no servidor.
- Mídia acima de 60 KiB é representada sem o binário para respeitar o limite do endpoint. Texto, links e metadados da mensagem continuam na fila.

## Banco de dados

As migrations `202611280001_agent_inbox.sql` e `202611280002_agent_queue.sql` criam a caixa privada e a reserva durável. Ambas são aditivas. A tabela não tem policies públicas; o backend usa service role.
