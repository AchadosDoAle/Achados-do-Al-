# Conector local do agente de promoções

## Objetivo desta primeira etapa

O computador que mantém a sessão do WhatsApp Web envia mensagens capturadas para o endpoint privado do site. O site apenas recebe e guarda os eventos em uma caixa de entrada. Esta etapa **não** interpreta promoções, não cria/edita ofertas, não converte links de afiliado e não publica em nenhum canal.

A análise e as decisões comerciais continuam sob responsabilidade do agente de IA, não de regras automáticas no site.

## Endpoint

`POST /api/agente/receber`

Cabeçalho obrigatório:

`Authorization: Bearer <AGENT_INGEST_TOKEN>`

Exemplo de corpo:

```json
{
  "sourceMessageId": "id-unico-da-mensagem-no-whatsapp",
  "sourceGroupId": "id-do-grupo",
  "sourceGroupName": "Promoções selecionadas",
  "senderName": "Participante",
  "messageText": "Produto por R$ 99,90. Link: https://exemplo.com/produto",
  "messageTimestamp": "2026-11-28T20:00:00.000Z",
  "media": [],
  "metadata": {
    "source": "whatsapp-web"
  }
}
```

O identificador `sourceMessageId` é obrigatório e único. Reenvios da mesma mensagem não criam uma segunda linha. O endpoint aceita até 20 mil caracteres de texto, 10 itens de mídia e corpo de até 128 KiB.

## Banco de dados

Aplicar a migration `supabase/migrations/202611280001_agent_inbox.sql` no projeto Supabase. A tabela `agent_inbox` fica sem políticas para usuários anônimos/autenticados. O acesso é feito exclusivamente no servidor com a service role.

## Configuração

Adicionar `AGENT_INGEST_TOKEN` nas variáveis de ambiente da hospedagem e no conector local. Usar um segredo longo e aleatório, diferente de qualquer outra senha. Nunca colocar esse segredo em código de navegador, repositório ou logs.

## Próximas etapas

1. Implementar o conector local que observa somente os grupos autorizados e envia texto/metadados de mídia.
2. Implementar leitura segura da caixa de entrada para o fluxo de análise do agente.
3. Ligar a análise de IA à revisão das promoções, com comparação de preço, deduplicação e validação de links.
4. Só então habilitar ações de cadastro/publicação explicitamente autorizadas.

O WhatsApp Web depende de uma sessão ativa no computador. Mensagens recebidas enquanto o computador estiver desligado ou desconectado podem não ser recuperáveis.
