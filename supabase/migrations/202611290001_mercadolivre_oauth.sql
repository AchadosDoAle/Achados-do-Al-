-- OAuth Mercado Livre: tokens criptografados no servidor e state de uso único.
-- A chave AES-256-GCM permanece exclusivamente nas variáveis de ambiente da Vercel.
create table if not exists public.mercadolivre_credentials (
  id smallint primary key default 1 check (id = 1),
  account_user_id bigint,
  account_nickname text,
  access_token_encrypted text not null,
  refresh_token_encrypted text not null,
  token_expires_at timestamptz not null,
  token_type text not null default 'Bearer',
  scope text,
  connection_status text not null default 'connected'
    check (connection_status in ('connected', 'reconnect_required', 'error')),
  last_authenticated_at timestamptz,
  last_refreshed_at timestamptz,
  last_refresh_status text,
  last_error_code text,
  refresh_lock_until timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.mercadolivre_oauth_states (
  id uuid primary key default gen_random_uuid(),
  state_hash text not null unique,
  code_verifier_encrypted text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  authorization_code_hash text unique,
  created_at timestamptz not null default now()
);

create index if not exists mercadolivre_oauth_states_expiry_idx
  on public.mercadolivre_oauth_states (expires_at)
  where consumed_at is null;

alter table public.mercadolivre_credentials enable row level security;
alter table public.mercadolivre_oauth_states enable row level security;

revoke all on table public.mercadolivre_credentials from anon, authenticated;
revoke all on table public.mercadolivre_oauth_states from anon, authenticated;

-- Sem policies para anon/authenticated. Apenas o backend com service_role
-- pode acessar essas tabelas. Não conceder a chave service_role ao cliente.
