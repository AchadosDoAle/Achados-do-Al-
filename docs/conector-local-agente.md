# Captura e análise de promoções do WhatsApp Web

## Fonte e limites

A fonte correta é a aba do WhatsApp Web aberta no Chrome. A sessão do aplicativo desktop é outra conta e não é usada por esta integração.

A extensão em `tools/whatsapp-web-extension` só injeta o leitor quando o usuário a ativa na aba `https://web.whatsapp.com`. A extensão não tem permissão para ler cookies, histórico do navegador, outras abas ou sites de empresas afiliadas. Ela não abre conversas automaticamente, não envia mensagens e não altera mensagens existentes.

A captura ocorre somente quando a conversa aberta é um grupo e o nome corresponde exatamente a um dos grupos configurados no popup. Para cobrir a lista “Compras”, configure localmente todos os nomes que aparecem nela, incluindo o grupo que o usuário indicou. Os nomes ficam no armazenamento local do perfil do Chrome e não são gravados no repositório. Mensagens de conversas pessoais, grupos não autorizados e mensagens enviadas pela própria conta são ignoradas.

A extensão lê apenas as mensagens textuais já carregadas no DOM da conversa aberta e acompanha mensagens novas enquanto a captura estiver ativa. Ela não percorre as conversas em segundo plano; para capturar outro grupo, abra esse grupo manualmente na mesma aba. Mídias não são enviadas. A fila local fica no armazenamento da extensão até o servidor aceitar a mensagem.

## Instalação local

1. Baixe o branch `feat/agente-ia-whatsapp-bridge` e abra `chrome://extensions`.
2. Ative “Modo do desenvolvedor” e use “Carregar sem compactação”, escolhendo a pasta `tools/whatsapp-web-extension`.
3. Na hospedagem do site, configure `AGENT_INGEST_TOKEN` com um segredo longo e exclusivo. Nunca use a chave service-role do Supabase.
4. Configure `OPENAI_API_KEY` e `AGENT_MODEL` como variáveis secretas no servidor.
5. Abra o WhatsApp Web, clique no ícone da extensão e informe o token e os nomes autorizados, um por linha.
6. Ao salvar, o Chrome pedirá acesso ao domínio do site para enviar mensagens ao endpoint. Ative a captura somente na aba do WhatsApp Web.

A extensão é um protótipo local do branch. Ela ainda não está instalada ou ativa no Chrome; o PR não foi mesclado nem publicado em produção.

## Caminho de cada mensagem

1. O leitor da aba ativa aceita apenas grupo e nome presente na lista local.
2. A extensão mantém uma fila local idempotente e envia texto e horário para `POST /api/agente/receber`.
3. O servidor exige `AGENT_INGEST_TOKEN`, limita corpo e campos, e grava em `public.agent_inbox`.
4. `GET /api/agente/processar` reserva no máximo uma mensagem, chama o endpoint OpenAI Responses configurado e guarda a classificação como proposta ou rejeição.
5. Uma oferta ou cupom fica para revisão. A análise não grava em `offers` ou `coupons`, não publica conteúdo e exige conferência de preço, disponibilidade ou validade.

O worker envia ao provedor OpenAI o nome do grupo, texto da mensagem e horário, sem nome do remetente. Cada mensagem processada pode gerar custo de API. O processamento está protegido por `CRON_SECRET` e só ocorre quando chamado. O plano Vercel atual rejeitou cron mais frequente que uma vez por dia, então não foi deixado nenhum cron enganoso no projeto. O PR permanece sem merge.

Os resultados usam os campos de oferta e cupom já existentes, entre eles `titulo`, `loja`, `categoria`, `preco_atual`, `link_produto`, `texto_publicacao`, `codigo`, `desconto` e `validade`.

## Segredos e banco

- `AGENT_INGEST_TOKEN` é um segredo dedicado de ingestão. Ele fica no servidor e no armazenamento local da extensão. Não coloque o valor real em arquivos versionados.
- `OPENAI_API_KEY` e `AGENT_MODEL` existem somente no servidor. A chave service-role do Supabase permanece somente no servidor.
- As migrations `202611280001_agent_inbox.sql`, `202611280002_agent_queue.sql` e `202611280003_agent_queue_fencing.sql` criam uma caixa privada e fila com reserva durável. Nenhuma tabela de ofertas ou cupons é alterada.
- O módulo `tools/whatsapp-bridge` pode ser usado em outro cliente desktop que possua a conta certa, mas não é a fonte desta sessão e não deve ser conectado ao robô do usuário.
