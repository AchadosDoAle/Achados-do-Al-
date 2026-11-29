-- Caixa de entrada do agente local do Achados do Alê.
-- Recebe mensagens capturadas pelo conector local do WhatsApp Web.
-- Não publica ofertas, não altera offers/coupons e não executa decisões de IA.
create table if not exists public.agent_inbox (
  id uuid primary key default gen_random_uuid(),
  source_message_id text not null unique,
  source_group_id text,
  source_group_name text,
  sender_name text,
  message_text text not null default '',
  message_timestamp timestamptz,
  media jsonb not null default '[]'::jsonb,
  raw_metadata jsonb not null default '{}'::jsonb,
  status text not null default 'received'
    check (status in ('received', 'processing', 'review', 'rejected', 'processed', 'error')),
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists agent_inbox_status_received_idx
  on public.agent_inbox (status, received_at);

alter table public.agent_inbox enable row level security;

-- Sem policies para anon/authenticated: somente o backend com service role
-- acessa esta caixa. A service role nunca deve ser enviada ao computador.
