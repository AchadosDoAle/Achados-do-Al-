-- Durable inbox lease and agent result fields. This migration is additive.
alter table public.agent_inbox
  add column if not exists attempt_count integer not null default 0,
  add column if not exists locked_until timestamptz,
  add column if not exists last_error text,
  add column if not exists agent_result jsonb;

create index if not exists agent_inbox_claim_idx
  on public.agent_inbox (received_at)
  where status = 'received';

create or replace function public.agent_claim_next()
returns setof public.agent_inbox
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  claimed_id uuid;
begin
  select id into claimed_id
  from public.agent_inbox
  where status = 'received'
     or (status = 'processing' and locked_until < now())
  order by received_at asc
  for update skip locked
  limit 1;

  if claimed_id is null then
    return;
  end if;

  return query
  update public.agent_inbox
  set status = 'processing',
      attempt_count = attempt_count + 1,
      locked_until = now() + interval '3 minutes',
      last_error = null
  where id = claimed_id
  returning *;
end;
$$;

revoke all on function public.agent_claim_next() from public, anon, authenticated;
grant execute on function public.agent_claim_next() to service_role;
