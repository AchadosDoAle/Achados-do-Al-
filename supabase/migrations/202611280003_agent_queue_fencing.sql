-- Fencing token prevents an expired worker from completing a message
-- after another worker has reclaimed its lease.
alter table public.agent_inbox
  add column if not exists lease_token uuid;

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
      lease_token = gen_random_uuid(),
      last_error = null
  where id = claimed_id
  returning *;
end;
$$;

revoke all on function public.agent_claim_next() from public, anon, authenticated;
grant execute on function public.agent_claim_next() to service_role;
